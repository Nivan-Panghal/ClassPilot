export type TextGenerationRequest = {
  system: string;
  prompt: string;
  maxTokens?: number;
};

export interface TextGenerationProvider {
  generate(request: TextGenerationRequest): Promise<string>;
}

type CloudflareRunResponse = {
  success?: boolean;
  result?: { response?: string };
  errors?: { message?: string }[];
};

class CloudflareWorkersAiProvider implements TextGenerationProvider {
  async generate({system,prompt,maxTokens=350}:TextGenerationRequest):Promise<string> {
    const accountId=process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken=process.env.CLOUDFLARE_API_TOKEN;
    const model=process.env.CLOUDFLARE_AI_MODEL || '@cf/meta/llama-3.1-8b-instruct-fast';
    if(!accountId || !apiToken) throw new Error('Cloudflare Workers AI is not configured.');

    const response=await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method:'POST',
        headers:{
          Authorization:`Bearer ${apiToken}`,
          'Content-Type':'application/json',
        },
        body:JSON.stringify({
          messages:[
            {role:'system',content:system},
            {role:'user',content:prompt},
          ],
          max_tokens:Math.min(800,Math.max(64,Math.floor(maxTokens))),
          temperature:0.3,
        }),
        cache:'no-store',
        signal:AbortSignal.timeout(30_000),
      },
    );
    const payload:CloudflareRunResponse=await response.json().catch(()=>({}));
    if(!response.ok || payload.success===false) {
      throw new Error(`Cloudflare Workers AI request failed with status ${response.status}.`);
    }
    const output=payload.result?.response;
    if(typeof output!=='string' || !output.trim()) {
      throw new Error('Cloudflare Workers AI returned no text.');
    }
    return output;
  }
}

const providers:Record<string,TextGenerationProvider>={
  cloudflare:new CloudflareWorkersAiProvider(),
};

export async function generateTextWithProvider(request:TextGenerationRequest):Promise<string> {
  const name=process.env.AI_PROVIDER || 'cloudflare';
  const provider=providers[name];
  if(!provider) throw new Error(`Unsupported AI provider: ${name}`);
  return provider.generate(request);
}
