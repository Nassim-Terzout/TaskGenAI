import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const { objective, hardDeadline, detail } = await req.json();

  const groqApiKey = process.env.GROQ_API_KEY;
  if (!groqApiKey) {
    return NextResponse.json({ error: 'Missing GROQ_API_KEY' }, { status: 500 });
  }

  const today = new Date().toISOString().slice(0, 10);

  // Build a prompt including hard deadline and detail instructions
  const prompt = `
You are an assistant that takes a project objective and returns a JSON array called "tasks".
Each element of "tasks" is an object with these fields:
- "task": the name of the task
- "summary": a brief description of the task
- "deadline": the deadline for the task in YYYY-MM-DD format

The overall hard deadline for the objective is ${hardDeadline}.

The user wants the detail level to be ${detail}:
- "broad" means fewer, high-level steps,
- "mild" means moderate number of steps,
- "heavy" means many detailed steps.

Use deadlines relative to today's date, which is ${today}, and ensure all task deadlines do not exceed the hard deadline.

Only return the JSON array of tasks. No explanation, no extra text.

Objective: """${objective}"""
`;

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${groqApiKey}`,
    },
    body: JSON.stringify({
      model: 'llama3-8b-8192',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant that returns JSON arrays of tasks based on user objectives.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
    }),
  });

  const text = await response.text();

  if (!response.ok) {
    return NextResponse.json(
      { error: 'Error from Groq API', status: response.status, raw: text },
      { status: 500 }
    );
  }

  let result;
  try {
    result = JSON.parse(text);
  } catch (err) {
    return NextResponse.json(
      { error: 'Invalid JSON response from Groq', raw: text },
      { status: 500 }
    );
  }

  const rawContent = result.choices?.[0]?.message?.content?.trim();

  if (!rawContent) {
    return NextResponse.json({ error: 'Empty response content from Groq' }, { status: 500 });
  }

  const match = rawContent.match(/\[\s*\{[\s\S]*?\}\s*\]/);
  if (!match) {
    return NextResponse.json({ error: 'Invalid JSON format from Groq', rawContent }, { status: 500 });
  }

  try {
    const tasks = JSON.parse(match[0]);
    if (
      !Array.isArray(tasks) ||
      !tasks.every(
        (t) =>
          typeof t.task === 'string' &&
          typeof t.summary === 'string' &&
          typeof t.deadline === 'string'
      )
    ) {
      return NextResponse.json({ error: 'Invalid tasks format', tasks }, { status: 500 });
    }

    return NextResponse.json({ tasks }, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to parse tasks JSON', rawContent }, { status: 500 });
  }
}









