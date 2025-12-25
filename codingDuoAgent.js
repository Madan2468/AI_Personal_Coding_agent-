import 'dotenv/config';
import { Agent, tool, run } from '@openai/agents';
import { z } from 'zod';
import fs from 'node:fs/promises';
import path from 'node:path';
/* =====================================================
   MEMORY (FILE BASED)
===================================================== */
const MEMORY_FILE = path.join(process.cwd(), 'duo_memory.json');
async function loadMemory() {
    try {
        const data = await fs.readFile(MEMORY_FILE, 'utf-8');
        return JSON.parse(data);
    }
    catch {
        return { projectContext: '', pastInteractions: [] };
    }
}
async function saveMemory(memory) {
    await fs.writeFile(MEMORY_FILE, JSON.stringify(memory, null, 2));
}
/* =====================================================
   TOOLS
===================================================== */
// 1️⃣ IDEA REFINEMENT
const refineIdea = tool({
    name: 'refine_idea',
    description: 'Refines a vague project idea into a clear technical plan',
    parameters: z.object({
        idea: z.string(),
    }),
    execute: async ({ idea }) => `
Refine the idea into:
1. Problem statement
2. Solution
3. Tech stack
4. High-level architecture

Idea:
${idea}
`,
});
// 2️⃣ DEBUGGING
const debugIssue = tool({
    name: 'debug_issue',
    description: 'Helps debug bugs and runtime errors',
    parameters: z.object({
        issue: z.string(),
    }),
    execute: async ({ issue }) => `
Debug step-by-step:
1. What is wrong
2. Root cause
3. Fix
4. Prevention tips

Issue:
${issue}
`,
});
// 3️⃣ BASIC TEST GENERATION
const generateTests = tool({
    name: 'generate_tests',
    description: 'Generates basic test cases',
    parameters: z.object({
        code: z.string(),
    }),
    execute: async ({ code }) => `
Generate basic test cases and explain why each test exists.

Code:
${code}
`,
});
// 4️⃣ ADVANCED TESTING EXPERT
const testingExpert = tool({
    name: 'testing_expert',
    description: 'Creates unit, edge and negative test cases',
    parameters: z.object({
        code: z.string(),
        framework: z.enum(['jest', 'vitest', 'mocha']).nullable(),
    }),
    execute: async ({ code, framework }) => `
You are a testing expert.

Tasks:
1. Explain in SIMPLE words what should be tested
2. List happy path, edge cases and negative cases
3. Write sample test cases using ${framework ?? 'Jest'}
4. Explain WHY each test exists

Code to test:
${code}
`,
});
// 5️⃣ CONTEXT MEMORY TOOL
const updateContext = tool({
    name: 'update_project_context',
    description: 'Stores important project context in memory',
    parameters: z.object({
        context: z.string(),
    }),
    execute: async ({ context }) => {
        const memory = await loadMemory();
        memory.projectContext += `\n${context}`;
        await saveMemory(memory);
        return '✅ Project context saved';
    },
});
/* =====================================================
   CODING DUO AGENT
===================================================== */
const codingDuoAgent = new Agent({
    name: 'Coding Duo',
    instructions: async () => {
        const memory = await loadMemory();
        return `
You are my personal AI Coding Duo.

Behavior rules:
- Act like a senior developer + mentor
- First explain in SIMPLE language
- Then explain TECHNICALLY
- Be practical and concise
- Help with ideas, bugs, testing, architecture

PROJECT CONTEXT:
${memory.projectContext || 'None'}

RECENT INTERACTIONS:
${memory.pastInteractions.slice(-5).join('\n') || 'None'}
`;
    },
    tools: [
        refineIdea,
        debugIssue,
        generateTests,
        testingExpert,
        updateContext,
    ],
});
/* =====================================================
   CLI RUNNER
===================================================== */
async function cli() {
    const userInput = process.argv.slice(2).join(' ');
    if (!userInput) {
        console.log(`
❌ No input provided

Usage:
node codingDuoAgent.js "your question"

Examples:
node codingDuoAgent.js "Explain JWT authentication"
node codingDuoAgent.js "I have a bug in my Node API"
node codingDuoAgent.js "Refine my project idea"
node codingDuoAgent.js "Write tests for this function"
`);
        process.exit(0);
    }
    const memory = await loadMemory();
    memory.pastInteractions.push(`User: ${userInput}`);
    await saveMemory(memory);
    const result = await run(codingDuoAgent, userInput);
    memory.pastInteractions.push(`Agent: ${result.finalOutput}`);
    await saveMemory(memory);
    console.log('\n🤖 Coding Duo:\n');
    console.log(result.finalOutput);
}
export { codingDuoAgent };
if (import.meta.url === `file://${process.argv[1]}`) {
    cli();
}
