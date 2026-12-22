# AI architecture

The current playground uses a deterministic keyword matcher over enabled local FAQs. It is a development mock and does not call OpenAI or generate model responses.

The intended provider abstraction will support approved knowledge retrieval, suggested replies, summaries and supervised assistance. Document processing, embeddings, provider calls and human handoff controls remain future work. CRM functions are independent of the assistant.
