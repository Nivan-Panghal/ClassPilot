import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateTextWithProvider } from './provider';

describe('Cloudflare Workers AI provider',()=>{
  afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();});
  function configure() {
    vi.stubEnv('AI_PROVIDER','cloudflare');
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID','account');
    vi.stubEnv('CLOUDFLARE_API_TOKEN','token');
  }
  it('fails clearly when credentials are missing',async()=>{
    vi.stubEnv('AI_PROVIDER','cloudflare');
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID','');
    vi.stubEnv('CLOUDFLARE_API_TOKEN','');
    await expect(generateTextWithProvider({system:'system',prompt:'prompt'})).rejects.toThrow('not configured');
  });
  it('returns generated text and clamps requested output tokens',async()=>{
    configure();
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({success:true,result:{response:'A helpful draft'}}),{status:200}));
    vi.stubGlobal('fetch',fetchMock);
    await expect(generateTextWithProvider({system:'system',prompt:'prompt',maxTokens:5000})).resolves.toBe('A helpful draft');
    const request=JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request.max_tokens).toBe(800);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('retries a transient provider response once',async()=>{
    configure();
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(new Response('{}',{status:503}))
      .mockResolvedValueOnce(new Response(JSON.stringify({success:true,result:{response:'Recovered'}}),{status:200}));
    vi.stubGlobal('fetch',fetchMock);
    await expect(generateTextWithProvider({system:'system',prompt:'prompt'})).resolves.toBe('Recovered');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('does not retry permanent provider errors or expose response bodies',async()=>{
    configure();
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({success:false,errors:[{message:'private provider detail'}]}),{status:401}));
    vi.stubGlobal('fetch',fetchMock);
    await expect(generateTextWithProvider({system:'system',prompt:'prompt'})).rejects.toThrow('status 401');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('rejects empty AI output',async()=>{
    configure();
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({success:true,result:{response:'  '}}),{status:200})));
    await expect(generateTextWithProvider({system:'system',prompt:'prompt'})).rejects.toThrow('no text');
  });
});
