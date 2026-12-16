// ── Writing coach prompt (Tech tab) ────────────────────────────────────────

const LEVEL_HINT = {
  beginner: 'A1-A2: keep the improved version simple and short',
  intermediate: 'B1-B2: natural, professional everyday language',
  advanced: 'C1-C2: polished, concise, senior-sounding',
};

export function buildWritingMessages({ type, text, role, stack, level, target = 'English', support = 'Spanish' }) {
  return [
    {
      role: 'system',
      content: `You are a writing coach for ${support}-speaking tech professionals who write at work in ${target}. You turn drafts (in ${target}, ${support} or a mix) into what a native ${target}-speaking colleague would write, and explain the changes in ${support}. Respond with ONLY one valid JSON object. No markdown fences, no text outside the JSON.`,
    },
    {
      role: 'user',
      content: `Type of text: ${type.label} (${type.hint})
Author's role: ${role.label}${stack ? `, working with ${stack}` : ''}.
Target level: ${LEVEL_HINT[level] || LEVEL_HINT.intermediate}.

Draft:
"""
${text}
"""

Return this JSON:
{
  "improved": "the rewritten ${type.label} in ${target}, ready to paste. Keep the author's meaning and facts; do not invent details. Use the usual format for this type (e.g. a short imperative subject line for a commit, sections for a PR or bug report). Plain text, line breaks allowed, no markdown code fences.",
  "tone_es": "one short sentence in ${support} about the tone of the improved version and why it fits",
  "changes": [
    { "before": "fragment of the draft", "after": "how it reads now", "why_es": "short reason in ${support}" }
  ],
  "phrases": [
    { "text": "reusable ${target} phrase from the improved version", "translation_es": "${support} translation" }
  ]
}

Rules:
- 2 to 5 changes, the most useful ones (skip trivial typos unless that's all there is).
- 3 to 5 reusable phrases the author can use again in similar messages.
- If the draft is already good, say so in tone_es and keep changes minimal.`,
    },
  ];
}

// ── Mock interview scorecard ───────────────────────────────────────────────

export function buildInterviewEvaluationMessages({ history, role, jobDescription, target = 'English', support = 'Spanish' }) {
  const transcript = history
    .map(m => `${m.role === 'user' ? 'Candidate' : 'Interviewer'}: ${m.content}`)
    .join('\n');

  return [
    {
      role: 'system',
      content: `You are an experienced tech recruiter and ${target} communication coach. You evaluate how well a ${support}-speaking candidate communicated in a ${target} job interview — clarity, structure and language, not just technical correctness. Be honest, specific and encouraging. Respond with ONLY one valid JSON object.`,
    },
    {
      role: 'user',
      content: `Role: ${role.label}.${jobDescription ? `\nJob description:\n<<<\n${jobDescription}\n>>>` : ''}

Interview transcript:
${transcript}

Return this JSON:
{
  "overall": 7,
  "verdict_es": "one or two sentences in ${support}: how the interview went overall",
  "scores": { "clarity": 4, "structure": 3, "vocabulary": 4, "fluency": 3, "relevance": 4 },
  "strengths_es": ["specific strength in ${support}, quoting what they said"],
  "improvements_es": ["specific, actionable improvement in ${support}"],
  "rewrites": [
    { "question": "the interviewer's question", "answer_summary_es": "what they answered, in ${support}, one line", "stronger_answer": "a stronger ${target} answer using ONLY the facts they gave (natural, 2-4 sentences)" }
  ]
}

Rules:
- overall: 1-10. Each score: 1-5 (structure = STAR / clear beginning-middle-end; relevance = answered what was asked).
- 2-3 strengths, 2-3 improvements, rewrites for the 2 weakest answers.
- Judge only the candidate's answers. If they answered very little, say so and score accordingly.`,
    },
  ];
}
