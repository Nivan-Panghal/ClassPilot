import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateTextWithProvider } from './provider';

describe('Cloudflare Workers AI provider',()=>{
  afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();});
  it('fails clearly when credentials are missing',async()=>{
    vi.stubEnv('AI_PROVIDER','cloudflare');
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID','');
    vi.stubEnv('CLOUDFLARE_API_TOKEN','');
    await expect(generateTextWithProvider({system:'system',prompt:'prompt'})).rejects.toThrow('not configured');
  });
  it('returns the generated response and clamps requested output tokens',async()=>{
    vi.stubEnv('AI_PROVIDER','cloudflare');
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID','account');
    vi.stubEnv('CLOUDFLARE_API_TOKEN','token');
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({success:true,result:{response:'A helpful draft'}}),{status:200}));
    vi.stubGlobal('fetch',fetchMock);
    await expect(generateTextWithProvider({system:'system',prompt:'prompt',maxTokens:5000})).resolves.toBe('A helpful draft');
    const request=JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request.max_tokens).toBe(800);
  });
  it('does not expose provider response bodies when the API rejects a request',async()=>{
    vi.stubEnv('AI_PROVIDER','cloudflare');
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID','account');
    vi.stubEnv('CLOUDFLARE_API_TOKEN','token');
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({success:false,errors:[{message:'private provider detail'}]}),{status:401})));
    await expect(generateTextWithProvider({system:'system',prompt:'prompt'})).rejects.toThrow('status 401');
    await expect(generateTextWithProvider({system:'system',prompt:'prompt'})).rejects.not.toThrow('private provider detail');
  });
  it('rejects empty AI output',async()=>{
    vi.stubEnv('AI_PROVIDER','cloudflare');
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID','account');
    vi.stubEnv('CLOUDFLARE_API_TOKEN','token');
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({success:true,result:{response:'  '}}),{status:200})));
    await expect(generateTextWithProvider({system:'system',prompt:'prompt'})).rejects.toThrow('no text');
  });
});
