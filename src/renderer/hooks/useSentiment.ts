/**
 * Simple keyword-based sentiment analysis for Live2D expression linkage.
 * Analyzes the agent's reply content and returns an expression event.
 */

type Expression = 'idle' | 'happy' | 'sad' | 'angry' | 'surprised' | 'thinking' | 'bored' | 'attention';

const PATTERNS: { expr: Expression; keywords: RegExp }[] = [
  // Happy / positive
  {
    expr: 'happy',
    keywords: /(?:哈哈|嘻嘻|开心|高兴|太好了|恭喜|成功|完成|没问题|当然|很棒|不错|好的|可以|喜欢|感谢|谢谢|love|happy|great|awesome|nice|good|sure|yes|glad|welcome|congrat|excellent|wonderful|perfect|amazing|😊|😄|🎉|✅|👍)/i,
  },
  // Sad / apologetic
  {
    expr: 'sad',
    keywords: /(?:抱歉|对不起|遗憾|难过|可惜|不幸|失败|无法|sorry|unfortunately|sad|fail|cannot|unable|couldn't|apologize|😢|😞|💔)/i,
  },
  // Angry / frustrated
  {
    expr: 'angry',
    keywords: /(?:错误|警告|危险|严重|不允许|禁止|error|warning|critical|fatal|danger|forbidden|denied|violation|😠|⚠️|🚫|❌)/i,
  },
  // Surprised / excited
  {
    expr: 'surprised',
    keywords: /(?:哇|天哪|居然|没想到|惊讶|意外|竟然|wow|whoa|amazing|incredible|unexpected|oh my|unbelievable|😮|😲|🤯|❗)/i,
  },
  // Thinking / explaining
  {
    expr: 'thinking',
    keywords: /(?:让我想想|分析|考虑|思考|可能|也许|或许|大概|看起来|似乎|hmm|let me think|perhaps|maybe|analyzing|consider|it seems|might be|🤔)/i,
  },
  // Bored / meh
  {
    expr: 'bored',
    keywords: /(?:无聊|没什么|随便|一般|还行|nothing special|whatever|meh|boring|so-so|😴|😐)/i,
  },
];

/**
 * Analyze text content and return the most fitting expression.
 * Scans the last ~200 chars for recency bias.
 */
export function detectSentiment(text: string): Expression {
  if (!text || text.length < 5) return 'idle';

  // Focus on the most recent part of the message for streaming
  const recent = text.slice(-300);

  for (const { expr, keywords } of PATTERNS) {
    if (keywords.test(recent)) {
      return expr;
    }
  }

  // Default: if the message is long enough and has content, show attention
  if (text.length > 20) return 'attention';

  return 'idle';
}

/**
 * Determine expression during streaming (partial content).
 * Returns 'thinking' for very short partial, then analyzes content.
 */
export function detectStreamingSentiment(partialText: string): Expression {
  if (!partialText || partialText.length < 10) return 'thinking';
  if (partialText.length < 30) return 'attention';
  return detectSentiment(partialText);
}
