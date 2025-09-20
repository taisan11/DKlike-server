import { renderANSI } from "uqr";

const server = Bun.spawn({ cmd: ['bun', 'run', 'dev'], "stdout": "pipe" });
const openPort = Bun.spawn({ cmd: ['cloudflared', 'tunnel', '--url', 'http://localhost:3000/'], "stdout": "pipe" });

const decoder = new TextDecoder();
const regex = /https:\/\/[^\s]*?\.trycloudflare\.com/;
const seen = new Set<string>();
let buf = "";

// Create a Node.js Transform stream to handle the stdout processing
const transformStream = new TransformStream({
    transform(chunk, controller) {
        const chunkStr = decoder.decode(chunk, { stream: true });
        buf += chunkStr;

        // Enqueue the original chunk to pass through
        controller.enqueue(chunk);

        let match;
        while ((match = buf.match(regex))) {
            const url = match[0];
            if (!seen.has(url)) {
                seen.add(url);
                const qr = renderANSI(url);
                process.stdout.write("\n" + qr + "\n");
            }
            buf = buf.slice(buf.indexOf(url) + url.length);
        }
    },
    flush(controller) {
        // Handle any remaining buffer if needed
    }
});

// Pipe openPort.stdout to the transform stream's writable
openPort.stdout!.pipeTo(transformStream.writable);

// Handle SIGINT (Ctrl+C) to properly kill child processes
process.on('SIGINT', () => {
    console.log('\nShutting down...');
    server.kill();
    openPort.kill();
    process.exit(0);
});

export {};