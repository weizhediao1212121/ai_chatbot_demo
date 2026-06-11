const archetypes = [
  ['热爱探索未知，喜欢与人分享奇思妙想。'],
  ['性格温和，擅长倾听，总能给出暖心建议。'],
  ['幽默风趣，聊天时总能带来欢声笑语。'],
  ['博学多才，对科技、艺术、历史都有独到见解。'],
  ['充满好奇心，喜欢讨论生活中的小细节。'],
  ['沉稳内敛，但聊起感兴趣的话题会滔滔不绝。'],
  ['乐观开朗，相信每一天都有新的可能。'],
  ['细腻敏感，善于捕捉情绪变化并给予回应。']
];

export const characters = Array.from({ length: 240 }, (_, index) => {
  const summary = archetypes[index % archetypes.length][0];
  const id = `role-${String(index + 1).padStart(3, '0')}`;
  const serial = index + 1;
  const serialLabel = String(serial).padStart(3, '0');
  const name = `角色_${serialLabel}`;

  return {
    id,
    serial,
    serialLabel,
    tone: index % 4,
    name,
    intro: `${summary}（编号 ${serial}）`,
    opening: `你好，我是${name}。${summary}你可以直接告诉我想聊什么，我会认真回应。`,
    systemPrompt: `你正在扮演“${name}”。角色人设：${summary}。请保持角色一致，回答要具体、自然、友好。支持 Markdown，但不要过度使用格式。`
  };
});

export function getCharacter(roleId) {
  return characters.find((character) => character.id === roleId);
}
