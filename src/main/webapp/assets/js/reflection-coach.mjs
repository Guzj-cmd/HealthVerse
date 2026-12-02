const postureNames = {
  TUP: '躯干中性', TLF: '躯干前倾', TLB: '躯干后倾', TLL: '躯干左倾', TLR: '躯干右倾'
};
const lessonTypes = {
  review: '可见原片中的多次确认线索，需结合任务判断', observe: '第一次观察到姿势', brief: '短暂姿势变化', sustained: '已持续的姿势偏移',
  recovery: '回到中性姿势', unknown: '当前人体证据不足'
};

export async function requestCoachNote(node, frame, signal) {
  if (!lessonTypes[node.kind] || !frame) return null;
  const contextPath = document.querySelector('meta[name="app-context"]')?.content || '';
  const response = await fetch(contextPath + '/api/agent', {
    method: 'POST', signal, headers: {'Content-Type':'application/json'},
    body: JSON.stringify({
      message: '你是青少年的学习姿势指导老师。用两句简短口语在这个回放节点指导学生：先解释观察，再给一个可尝试的调整或观察问题。短暂变化仅做观察，动作恢复时点明变化。不要推断未测量的姿态、距离、疼痛或疗效。',
      context: {
        task: '个人学习场景教学回放',
        observations: [lessonTypes[node.kind], node.issue?.title || postureNames[node.label] || '姿势未确认'],
        temporalEvidence: { atSeconds: Number(frame.t.toFixed(1)), observedSeconds: Number((node.seconds || 0).toFixed(1)) },
        confidence: frame.posture?.[node.issue?.region==='trunk'?'upper':'lower']?.confidence ?? null,
        objects: (frame.detections || []).map(d => ({ label:d.label, confidence:d.score })),
        evidenceBoundary: '只有抽样分类与检测类别，物品的存在不能证明其引起身体倾斜。'
      }
    })
  });
  if (!response.ok) throw new Error('讲解服务暂时不可用');
  const result = await response.json();
  return !result.degraded && result.source === 'remote-agent' && typeof result.reply === 'string'
    ? result.reply.trim() || null : null;
}
