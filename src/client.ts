import { env } from "bun";
import { Ollama, type Message } from "ollama";

class OllamaWithQueue {
    private queue: (() => Promise<void>)[] = [];
    private onEnqueue: (() => void) | null = null;
    private ollama: Ollama;
    private ollama_model: string;
    constructor() {
        const ollama_model = env.OLLAMA_MODEL;
        if (!ollama_model) {
            throw new Error("OLLAMA_MODEL environment variable required");
        }
        this.ollama_model = ollama_model;
        this.ollama = new Ollama({
            host: env.OLLAMA_HOST,
        });
    }

    async run() {
        while (true) {
            while (this.queue.length !== 0) {
                const q = this.queue.pop()!;
                await q();
            }
            const { promise, resolve } = Promise.withResolvers();
            this.onEnqueue = resolve;
            await promise;
            this.onEnqueue = null;
        }
    }

    private enqueueJob(job: () => Promise<void>) {
        this.queue.unshift(job);
        this.onEnqueue?.();
    }

    chat(messages: Message[]): Promise<string> {
        const { promise, resolve } = Promise.withResolvers<string>();

        this.enqueueJob(async () => {
            const chatres = await this.ollama.chat({
                model: this.ollama_model,
                messages,
                stream: false, // TODO: trueにしてデバッグ用にリアルタイムで見れる機能を追加する
            });
            resolve(chatres.message.content);
        });

        return promise;
    }
}

export const client = new OllamaWithQueue;
