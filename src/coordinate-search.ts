// Walks each parameter by its step while the score keeps improving, halving
// steps that stall. Deterministic: same start and evaluate, same answer.
export async function coordinateSearch(
  start: readonly number[],
  evaluate: (values: readonly number[]) => Promise<number>,
  initialSteps: readonly number[],
  minimumSteps: readonly number[],
  rounds: number,
) {
  const steps = [...initialSteps];
  let best = [...start];
  const initialScore = await evaluate(best);
  let bestScore = initialScore;

  for (let round = 0; round < rounds; round++) {
    for (let parameter = 0; parameter < best.length; parameter++) {
      if (steps[parameter] < minimumSteps[parameter]) continue;
      let moved = false;
      for (const direction of [1, -1]) {
        for (;;) {
          const candidate = [...best];
          candidate[parameter] += direction * steps[parameter];
          const score = await evaluate(candidate);
          if (score >= bestScore - 0.000001) break;
          best = candidate;
          bestScore = score;
          moved = true;
        }
      }
      if (!moved) steps[parameter] /= 2;
    }
    if (!steps.some((step, parameter) => step >= minimumSteps[parameter])) break;
  }
  return { values: best, score: bestScore, initialScore };
}
