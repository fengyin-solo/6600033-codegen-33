import type { MCResult, HypTestResult, MCScenario } from '../store/mc'

export type AudienceType = 'expert' | 'business'

export interface ConclusionData {
  simulation: {
    title: string
    summary: string
    details: string[]
    interpretation: string
  } | null
  hypothesis: {
    title: string
    summary: string
    details: string[]
    interpretation: string
    recommendation: string
  } | null
}

const scenarioMeta: Record<string, { expertName: string; businessName: string; unit: string; expertInterpretation: string; businessInterpretation: string }> = {
  pi: {
    expertName: 'π值蒙特卡洛估计',
    businessName: '圆周率估算',
    unit: '',
    expertInterpretation: '通过几何概率法（投点法）估计圆周率，样本量越大估计精度越高，收敛速度为O(1/√n)。',
    businessInterpretation: '用随机投点的方式计算圆周率，投的点越多结果越准确。'
  },
  brownian: {
    expertName: '一维布朗运动',
    businessName: '粒子随机游走轨迹',
    unit: '',
    expertInterpretation: '布朗运动服从正态增量过程，位移分布为N(0, σ²t)，具有马尔可夫性和连续路径性质。',
    businessInterpretation: '模拟粒子在液体中的随机运动轨迹，每一步的移动方向和距离都是随机的。'
  },
  option: {
    expertName: '欧式看涨期权定价',
    businessName: '期权价格估算',
    unit: '元',
    expertInterpretation: '基于风险中性测度，通过蒙特卡洛模拟标的资产期末价格分布，贴现期望收益得到期权价值。收敛速度取决于波动率和到期时间。',
    businessInterpretation: '估算一份期权的合理价格，考虑股价波动、时间价值和无风险利率等因素。'
  },
  random_walk: {
    expertName: '对称随机游走',
    businessName: '随机游走过程',
    unit: '步',
    expertInterpretation: '一维对称随机游走是鞅过程，具有常返性，位移方差随步数线性增长，服从中心极限定理。',
    businessInterpretation: '模拟一个每一步随机向左或向右走的过程，观察最终到达的位置。'
  },
  diffusion: {
    expertName: '二维扩散过程',
    businessName: '粒子扩散距离',
    unit: '',
    expertInterpretation: '二维扩散满足爱因斯坦关系，均方位移⟨r²⟩=4Dt，位移服从瑞利分布，扩散系数D决定扩散速率。',
    businessInterpretation: '模拟粒子在平面上的自由扩散，观察经过一段时间后粒子离开原点的距离。'
  },
  gambler: {
    expertName: '赌徒破产问题',
    businessName: '破产概率估算',
    unit: '%',
    expertInterpretation: '不利赌局（p<0.5）下赌徒必然破产（概率1），首达时具有重尾分布。破产概率与初始资金和目标资金的比例相关。',
    businessInterpretation: '计算在不利赌局中，赌徒把钱输光的可能性有多大。本金越少、目标越高，破产概率越大。'
  }
}

function calcStats(samples: number[]) {
  const n = samples.length
  const mean = samples.reduce((a, b) => a + b, 0) / n
  const variance = samples.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1 || 1)
  const std = Math.sqrt(variance)
  const sorted = [...samples].sort((a, b) => a - b)
  const median = sorted[Math.floor(n / 2)]
  const q1 = sorted[Math.floor(n / 4)]
  const q3 = sorted[Math.floor(3 * n / 4)]
  const min = sorted[0]
  const max = sorted[n - 1]
  return { mean, std, variance, median, q1, q3, min, max, n }
}

export function generateSimulationConclusion(result: MCResult, scenario: MCScenario, audience: AudienceType): { title: string; summary: string; details: string[]; interpretation: string } {
  const meta = scenarioMeta[result.scenario] || {
    expertName: scenario.name,
    businessName: scenario.name,
    unit: '',
    expertInterpretation: '蒙特卡洛模拟结果。',
    businessInterpretation: '模拟结果分析。'
  }

  const stats = calcStats(result.samples)
  const ciLow = stats.mean - 1.96 * stats.std / Math.sqrt(stats.n)
  const ciHigh = stats.mean + 1.96 * stats.std / Math.sqrt(stats.n)

  if (audience === 'expert') {
    const details: string[] = []

    details.push(`样本量 N = ${stats.n}，样本均值 μ̂ = ${stats.mean.toFixed(6)}，样本标准差 σ̂ = ${stats.std.toFixed(6)}`)
    details.push(`95% 置信区间: [${ciLow.toFixed(6)}, ${ciHigh.toFixed(6)}]，标准误 SE = ${(stats.std / Math.sqrt(stats.n)).toFixed(6)}`)
    details.push(`中位数 ${stats.median.toFixed(6)}，四分位距 IQR = [${stats.q1.toFixed(6)}, ${stats.q3.toFixed(6)}]`)
    details.push(`取值范围: [${stats.min.toFixed(6)}, ${stats.max.toFixed(6)}]`)

    if (result.trueValue !== undefined && result.error !== undefined) {
      const relErr = (result.error / Math.abs(result.trueValue) * 100).toFixed(4)
      details.push(`与真实值 ${result.trueValue.toFixed(6)} 的绝对误差 = ${result.error.toFixed(6)}，相对误差 = ${relErr}%`)
    }

    return {
      title: meta.expertName + ' · 模拟结果分析',
      summary: `基于 ${result.iterations} 次蒙特卡洛模拟，估计值为 ${result.estimate.toFixed(6)}${meta.unit ? ' ' + meta.unit : ''}。`,
      details,
      interpretation: meta.expertInterpretation
    }
  } else {
    const details: string[] = []

    details.push(`共进行了 ${result.iterations} 次模拟实验`)
    details.push(`平均结果约为 ${stats.mean.toFixed(4)}${meta.unit ? ' ' + meta.unit : ''}`)
    details.push(`大多数结果落在 ${stats.q1.toFixed(2)} 到 ${stats.q3.toFixed(2)} 之间`)
    details.push(`最小 ${stats.min.toFixed(2)}，最大 ${stats.max.toFixed(2)}`)

    if (result.trueValue !== undefined && result.error !== undefined) {
      const relErr = (result.error / Math.abs(result.trueValue) * 100).toFixed(2)
      details.push(`和真实值相比，误差约为 ${relErr}%`)
    }

    return {
      title: meta.businessName + ' · 结果说明',
      summary: `经过 ${result.iterations} 次随机模拟，我们估算出结果大约是 ${result.estimate.toFixed(4)}${meta.unit ? ' ' + meta.unit : ''}。`,
      details,
      interpretation: meta.businessInterpretation
    }
  }
}

export function generateHypothesisConclusion(testResult: HypTestResult, audience: AudienceType): { title: string; summary: string; details: string[]; interpretation: string; recommendation: string } {
  if (audience === 'expert') {
    const details: string[] = []

    details.push(`检验类型: ${testResult.testType}（双侧检验）`)
    details.push(`检验统计量 t = ${testResult.statistic}，自由度 df = ${testResult.df ?? 'N/A'}`)
    details.push(`p 值 = ${testResult.pValue}，显著性水平 α = ${testResult.alpha}`)
    details.push(`检验结论: ${testResult.significant ? '拒绝原假设 H₀' : '不拒绝原假设 H₀'}`)

    let interpretation = ''
    if (testResult.significant) {
      interpretation = `在 α = ${testResult.alpha} 的显著性水平下，p = ${testResult.pValue} < α，因此拒绝原假设，认为两组样本的均值存在统计学意义上的显著差异。`
    } else {
      interpretation = `在 α = ${testResult.alpha} 的显著性水平下，p = ${testResult.pValue} ≥ α，因此没有足够的证据拒绝原假设，尚不能认为两组样本的均值存在显著差异。`
    }

    const recommendation = testResult.significant
      ? '建议进一步探究差异的来源及效应量大小，可结合置信区间和实际业务意义判断差异的重要性。'
      : '建议检查样本量是否足够，或考虑使用非参数检验方法验证结论的稳健性。'

    return {
      title: '假设检验 · 统计推断报告',
      summary: testResult.significant ? `两组样本均值差异显著（p = ${testResult.pValue}）` : `两组样本均值无统计学显著差异（p = ${testResult.pValue}）`,
      details,
      interpretation,
      recommendation
    }
  } else {
    const details: string[] = []

    details.push(`我们比较了两组数据的平均值`)
    details.push(`使用的方法是独立样本 T 检验`)
    details.push(`判断标准：如果 p 值小于 0.05，就认为两组有明显差别`)
    details.push(`本次检验的 p 值是 ${testResult.pValue}`)

    let interpretation = ''
    if (testResult.significant) {
      interpretation = '检验结果显示两组数据有明显的差别，这种差别不太可能是偶然造成的。'
    } else {
      interpretation = '检验结果显示两组数据没有明显的差别，目前的证据还不足以证明它们不一样。'
    }

    const recommendation = testResult.significant
      ? '可以认为两组确实存在差异，建议结合实际情况进一步分析差异有多大、是否重要。'
      : '如果需要确认两组是否真的没有差异，可以收集更多数据再做检验。'

    return {
      title: '对比分析 · 结果说明',
      summary: testResult.significant ? '两组数据有明显差别' : '两组数据没有发现明显差别',
      details,
      interpretation,
      recommendation
    }
  }
}

export function generateConclusion(result: MCResult | null, testResult: HypTestResult | null, scenario: MCScenario, audience: AudienceType): ConclusionData {
  return {
    simulation: result ? generateSimulationConclusion(result, scenario, audience) : null,
    hypothesis: testResult ? generateHypothesisConclusion(testResult, audience) : null
  }
}
