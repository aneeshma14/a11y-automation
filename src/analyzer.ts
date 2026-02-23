import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import type { Result } from "axe-core";

export async function analyzeAccessibility(url: string): Promise<string> {
    const browser = await chromium.launch({ headless: true });

    try {
        const context = await browser.newContext();
        const page = await context.newPage();

        console.error(`Navigating to ${url}...`);
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });

        console.error(`Running Axe-core analysis on ${url}...`);
        const Builder = AxeBuilder as any;
        const results = await new Builder({ page }).analyze();

        return formatReport(url, results.violations);
    } finally {
        await browser.close();
    }
}

function formatReport(url: string, violations: Result[]): string {
    if (violations.length === 0) {
        return `## Accessibility Report for ${url}\n\n✅ Excellent! No accessibility violations found.`;
    }

    let report = `## Accessibility Report for ${url}\n\n`;
    report += `🚫 Found **${violations.length}** violations.\n\n`;

    // Group by impact
    const critical = violations.filter(v => v.impact === 'critical');
    const serious = violations.filter(v => v.impact === 'serious');
    const moderate = violations.filter(v => v.impact === 'moderate');
    const minor = violations.filter(v => v.impact === 'minor');

    report += `### Summary\n`;
    if (critical.length > 0) report += `- **Critical**: ${critical.length}\n`;
    if (serious.length > 0) report += `- **Serious**: ${serious.length}\n`;
    if (moderate.length > 0) report += `- **Moderate**: ${moderate.length}\n`;
    if (minor.length > 0) report += `- **Minor**: ${minor.length}\n\n`;

    report += `### Detailed Violations\n\n`;

    violations.forEach((violation, index) => {
        report += `#### ${index + 1}. [${violation.impact?.toUpperCase()}] ${violation.help}\n`;
        report += `- **Description**: ${violation.description}\n`;
        report += `- **Impact**: ${violation.impact}\n`;
        report += `- **Help URL**: ${violation.helpUrl}\n`;

        // List specific nodes (up to 3 to avoid making the MCP response too massive)
        const nodesToReport = violation.nodes.slice(0, 3);
        report += `- **Affected Elements** (${violation.nodes.length} total):\n`;
        nodesToReport.forEach(node => {
            report += `  - \`${node.html}\`\n`;
            if (node.failureSummary) {
                // Split summary and indent properly
                const summarized = node.failureSummary.split('\n').map(line => `    > ${line}`).join('\n');
                report += `${summarized}\n`;
            }
        });

        if (violation.nodes.length > 3) {
            report += `  - *...and ${violation.nodes.length - 3} more elements.*\n`;
        }
        report += '\n';
    });

    return report;
}
