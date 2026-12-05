export const SAMPLES = [
  {
    name: "Support Bot",
    prompt:
      "You are a helpful support agent for Acme Cloud. Answer questions about billing and account access. Be friendly. Don't make up information. If you are not sure, say so.",
  },
  {
    name: "Resume Grader",
    prompt:
      "Review this resume and tell me if it is good for a software engineer job. Give some tips to make it better.",
  },
  {
    name: "Code Reviewer",
    prompt: "Check my code for bugs and make it better. Explain what you changed.",
  },
] as const;
