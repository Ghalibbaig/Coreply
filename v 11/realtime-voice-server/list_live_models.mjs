import 'dotenv/config';

const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

if (!apiKey) {
  console.error('LIST_MODELS missing GEMINI_API_KEY/GOOGLE_API_KEY');
  process.exit(1);
}

async function list(version) {
  const response = await fetch(`https://generativelanguage.googleapis.com/${version}/models?key=${apiKey}`);
  const body = await response.json();

  console.log(`LIST_MODELS ${version} status=${response.status}`);
  if (!response.ok) {
    console.log(JSON.stringify(body));
    return;
  }

  const matches = (body.models || [])
    .map((model) => ({
      name: model.name,
      methods: model.supportedGenerationMethods || [],
    }))
    .filter((model) => /live|audio/i.test(model.name) || model.methods.some((method) => /bidi|audio/i.test(method)));

  for (const match of matches) {
    console.log(`${match.name} :: ${match.methods.join(', ')}`);
  }

  console.log(`LIST_MODELS ${version} matches=${matches.length}`);
}

await list('v1beta');
await list('v1alpha');