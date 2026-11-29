export function sameIds(left = [], right = []) {
  return left.length === right.length && [...left].sort().every((id, index) => id === [...right].sort()[index]);
}

export function evaluateTask(task, selectedOptionIds, selectedEvidenceIds) {
  const answerCorrect = sameIds(selectedOptionIds, task.correctOptionIds);
  const evidenceCorrect = !task.requireEvidence || task.acceptedEvidenceSets.some((set) => sameIds(selectedEvidenceIds, set));
  let errorType = null;
  if (!answerCorrect) errorType = task.type === 'find' ? 'fact_not_found' : 'conclusion_beyond_data';
  else if (!evidenceCorrect) errorType = 'similar_not_proving';
  return { answerCorrect, evidenceCorrect, complete: answerCorrect && evidenceCorrect, errorType };
}

function normalizeHintText(value) {
  return String(value ?? '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function hintRevealsAnswer(hint, task) {
  const hintTexts = Object.values(hint?.text || {}).map(normalizeHintText).filter(Boolean);
  const correctTexts = (task?.options || [])
    .filter((option) => (task.correctOptionIds || []).includes(option.id))
    .flatMap((option) => Object.values(option.text || {}).map(normalizeHintText))
    .filter(Boolean);
  return correctTexts.some((answer) => answer.length >= 4 && hintTexts.some((hintText) => hintText.includes(answer)));
}

export function nextHint(task, usedCount) {
  const level = Math.min(usedCount + 1, 3);
  return (task.hints || []).find((hint) => hint.level === level && !hintRevealsAnswer(hint, task)) || null;
}

export function taskLabel(task, copy) {
  const labels = { infer_evidence: copy.infer, claim_check: copy.claim_check, find: copy.find };
  return labels[task.type] || copy.task;
}
