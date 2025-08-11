import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const { objective } = await req.json();

  const groqApiKey = process.env.GROQ_API_KEY;
  if (!groqApiKey) {
    return NextResponse.json({ error: 'Missing GROQ_API_KEY' }, { status: 500 });
  }

  const prompt = `
You are an assistant that takes a project objective and returns a JSON array called "tasks".
Each element of "tasks" is an object with these fields:
- "task": the name of the task
- "summary": a brief description of the task
- "deadline": the deadline for the task in YYYY-MM-DD format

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
      temperature: 0.3,
    }),
  });

  const text = await response.text();
  console.log('Raw response text:', text);

  // Try parsing JSON now, but catch errors
  let result;
  try {
    result = JSON.parse(text);
  } catch (err) {
    console.error('Failed to parse JSON:', err);
    // Return the raw response text so you can see the error content in the frontend
    return NextResponse.json({ error: 'Invalid JSON response', raw: text }, { status: 500 });
  }

  const rawContent = result.choices?.[0]?.message?.content?.trim();

  if (!rawContent) {
    return NextResponse.json({ error: 'Empty content from Groq' }, { status: 500 });
  }

  const match = rawContent.match(/\[\s*\{[\s\S]*?\}\s*\]/);
  if (!match) {
    console.error('Failed to extract JSON array from response content:', rawContent);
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
    console.error('Failed to parse tasks JSON:', err);
    return NextResponse.json({ error: 'Failed to parse tasks JSON', rawContent }, { status: 500 });
  }
}







