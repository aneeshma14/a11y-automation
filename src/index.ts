import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { z } from "zod";
import express from "express";
import { analyzeAccessibility } from "./analyzer.js";

const server = new McpServer({
    name: "Accessibility Testing MCP Server",
    version: "1.0.0"
});

server.tool(
    "analyze_accessibility",
    {
        url: z.string().url().describe("The URL of the webpage to test for accessibility."),
    },
    async ({ url }) => {
        try {
            console.error(`Analyzing accessibility for: ${url}`);
            const report = await analyzeAccessibility(url);

            return {
                content: [{ type: "text", text: report }]
            };
        } catch (error) {
            console.error(error);
            return {
                content: [{ type: "text", text: `Error analyzing accessibility: ${error instanceof Error ? error.message : String(error)}` }],
                isError: true,
            };
        }
    }
);

async function runStdio() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Accessibility Testing MCP Server running on stdio");
}

async function runHttp() {
    const app = express();
    let transport: SSEServerTransport;

    app.get("/sse", async (req, res) => {
        transport = new SSEServerTransport("/message", res);
        await server.connect(transport);
    });

    app.post("/message", async (req, res) => {
        if (transport) {
            await transport.handlePostMessage(req, res);
        } else {
            res.status(503).send("SSE connection not established");
        }
    });

    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.error(`Accessibility Testing MCP Server running HTTP/SSE at http://localhost:${PORT}`);
        console.error(`- SSE endpoint: http://localhost:${PORT}/sse`);
        console.error(`- Message endpoint: http://localhost:${PORT}/message`);
    });
}

async function main() {
    const args = process.argv.slice(2);
    if (args.includes("--http")) {
        await runHttp();
    } else {
        await runStdio();
    }
}

main().catch(console.error);
