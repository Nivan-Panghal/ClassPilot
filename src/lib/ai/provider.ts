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
};

const RETRYABLE_STATUS = new Set([408, 409, 425, 429, 500, 502, 503, 504]);

class CloudflareWorkersAiProvider implements TextGenerationProvider {
  async generate({system,prompt,maxTokens=350}:TextGenerationRequest):Promise<string> {
    const accountId=process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken=process.env.CLOUDFLARE_API_TOKEN;
    const model=process.env.CLOUDFLARE_AI_MODEL || '@cf/meta/llama-3.1-8b-instruct-fast';
    if(!accountId || !apiToken) throw new Error('Cloudflare Workers AI is not configured.');

    let lastError: Error | undefined;
    for(let attempt=0;attempt<2;attempt+=1) {
      try {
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
          const error=new Error(`Cloudflare Workers AI request failed with status ${response.status}.`);
          if(attempt===0 && RETRYABLE_STATUS.has(response.status)) {
            lastError=error;
            await new Promise(resolve=>setTimeout(resolve,350));
            continue;
          }
          throw error;
        }
        const output=payload.result?.response;
        if(typeof output!=='string' || !output.trim()) {
          throw new Error('Cloudflare Workers AI returned no text.');
        }
        return output;
      } catch(error) {
        if(error instanceof Error && (
          error.message.startsWith('Cloudflare Workers AI request failed') ||
          error.message === 'Cloudflare Workers AI returned no text.'
        )) throw error;
        lastError=error instanceof Error ? error : new Error('AI provider request failed.');
        if(attempt===0) {
          await new Promise(resolve=>setTimeout(resolve,350));
          continue;
        }
      }
    }
    throw new Error(lastError ? 'Cloudflare Workers AI is temporarily unavailable.' : 'Cloudflare Workers AI request failed.');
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
