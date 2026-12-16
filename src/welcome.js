// ── Static English welcome messages (instant, no LLM call) ─────────────────
// Used when the session is in English with immersion guidance. Other languages
// and the Spanish-first mode ask the tutor to open the session instead.

export function englishWelcome(mode, topic) {
  const welcomeMessages = {
    conversation: {
      reply: topic
        ? `Hi there! 😊 Great to see you — I'm glad you're here to practice. So you want to talk about "${topic}"? Love that! It's a really interesting topic. Let's jump in — what's the first thing that comes to mind when you think about ${topic}?`
        : `Hi! 😊 Welcome back — it's great to have you here. Today we'll chat like friends, and I'll give you natural phrases to echo along the way. So, what's on your mind? Pick any topic you like — anything goes!`,
      echo_phrase: topic
        ? {
            phrase: `I'd love to talk about ${topic}.`,
            tip: "Stress the topic — say it like you're genuinely interested",
            chunks: `I'd love to | talk about | ${topic}`
          }
        : {
            phrase: "It's great to be here — let's get started.",
            tip: "Warm and natural — smile while you say it",
            chunks: "It's great to be here | let's get started"
          },
      pause_repeat: topic
        ? `${topic} is something I've always found really interesting.`
        : "I'm really looking forward to hearing what you have to say.",
      nudge: '',
      challenge: topic
        ? `Tell me: why does "${topic}" interest you? Try to answer in 2-3 sentences.`
        : 'Try saying: "I want to talk about..." and finish with your own topic.',
      new_words: [],
    },
    interview: {
      reply: topic
        ? `Hi! Welcome, and thanks for coming in today 😊. I'm really happy to meet you. I'll be conducting your interview for the ${topic} position — we're excited about this role and looking for someone special. So let's start easy — could you tell me a little about yourself and your experience with ${topic}?`
        : `Hi! Welcome, and thanks for being here today 😊. I'm looking forward to this conversation. Before we dive in, what kind of role are you interviewing for? Tell me the position or industry, and I'll make this feel like a real interview.`,
      echo_phrase: topic
        ? {
            phrase: `I've been working in ${topic} for a while now, and I really enjoy the challenges it brings.`,
            tip: "Confident but natural — don't rush, let each part land",
            chunks: `I've been working in ${topic} | for a while now | and I really enjoy | the challenges it brings`
          }
        : {
            phrase: "Thanks for having me — I'm really excited to be here.",
            tip: "Say it warmly, with genuine energy — stress EXCITED",
            chunks: "Thanks for having me | I'm really excited | to be here"
          },
      pause_repeat: topic
        ? `What excites me most about this ${topic} role is the opportunity to make a real impact.`
        : "What excites me most about this role is the opportunity to grow and contribute to the team.",
      nudge: '',
      challenge: topic
        ? `Try answering: "What's the biggest challenge you've faced in ${topic}, and how did you handle it?"`
        : 'Try giving a 30-second introduction: your background, what you do, and why you\'re here.',
      new_words: [],
    },
    shadowing: {
      reply: topic
        ? `Welcome to shadowing practice! 🎧 Today we're working with "${topic}". I'll say a phrase — your job is to speak along WITH me, matching rhythm and melody, not just repeating after. Ready? Listen first, then shadow on the second play.`
        : `Welcome to shadowing practice! 🎧 I'll say a phrase — your job is to speak along WITH me, copying my rhythm and melody, not repeating after. Listen once, then shadow on the replay. Let's begin.`,
      echo_phrase: topic
        ? {
            phrase: `The thing I love most about ${topic} is how much there is to explore.`,
            tip: "Match the rising and falling — don't flatten the sentence",
            chunks: `The thing I love most | about ${topic} | is how much | there is to explore`
          }
        : {
            phrase: "The more I practice, the more natural it starts to feel.",
            tip: "Follow the melody — stress MORE and NATURAL",
            chunks: "The more I practice | the more natural | it starts to feel"
          },
      pause_repeat: topic
        ? `Once you get into it, ${topic} kind of pulls you in.`
        : "Once you get into it, it kind of pulls you in.",
      nudge: '',
      challenge: topic
        ? `Replay and shadow the echo phrase at full speed. Try to start a beat after I begin.`
        : `Replay and shadow the echo phrase at full speed. Start a beat after I begin.`,
      new_words: [],
    },
    echoing: {
      reply: topic
        ? `Hey! 😊 Welcome to your echo drill session! Today's theme is "${topic}" — I'll give you real phrases people use when talking about ${topic}. Just listen, repeat, and make them yours. Let's go!`
        : `Hey! 😊 Glad you're here for some echo practice! I'll throw you natural phrases to listen to and repeat. It's all about rhythm and feeling. Ready? Let's warm up:`,
      echo_phrase: topic
        ? {
            phrase: `Let's talk about ${topic} — it's a great topic to practice.`,
            tip: "Say it smoothly — connect 'let's talk' together like one word",
            chunks: `Let's talk about | ${topic} | it's a great topic | to practice`
          }
        : {
            phrase: "I'm ready to get started — let's do this!",
            tip: "Say it with energy and a smile — stress READY and DO THIS",
            chunks: "I'm ready | to get started | let's do this"
          },
      pause_repeat: topic
        ? `I find ${topic} really fascinating — there's so much to explore.`
        : "This is going to be a great practice session — I can feel it.",
      nudge: '',
      challenge: topic
        ? `Now try: "One thing I'd love to learn more about ${topic} is..."`
        : 'Now try: "I can\'t wait to see how much I improve."',
      new_words: [],
    },
  };

  return welcomeMessages[mode] || welcomeMessages.conversation;
}
