#!/usr/bin/env node
/**
 * LinkedIn Connection Manager MVP
 * Parse, categorize, search, and draft outreach for your LinkedIn connections
 */

import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'fs';
import { parse } from 'csv-parse/sync';
import inquirer from 'inquirer';
import chalk from 'chalk';
import open from 'open';

interface Connection {
  firstName: string;
  lastName: string;
  email?: string;
  company?: string;
  position?: string;
  location?: string;
  industry?: string;
  linkedinUrl?: string;
  connectedDate?: string;
}

interface Category {
  name: string;
  keywords: string[];
  color: string;
}

const CATEGORIES: Category[] = [
  { name: "MEP Firms", keywords: ["mechanical", "electrical", "plumbing", "mep", "hvac", "engineering"], color: "blue" },
  { name: "Contractors", keywords: ["contractor", "construction", "builder", " mechanical contractor", "subcontractor"], color: "green" },
  { name: "Data Centers", keywords: ["data center", "datacenter", "hyperscale", "cloud", "server"], color: "purple" },
  { name: "Healthcare", keywords: ["hospital", "healthcare", "medical", "clinic", "facility"], color: "red" },
  { name: "Manufacturers", keywords: ["trane", "daikin", "carrier", "johnson controls", "lennox", "manufacturer"], color: "yellow" },
  { name: "Rep Firms", keywords: ["rep", "representative", "agency", "manufacturer rep"], color: "cyan" },
  { name: "Owners/Developers", keywords: ["owner", "developer", "property", "real estate", "investment"], color: "magenta" },
];

// Default categories for positions
const POSITION_CATEGORIES: Record<string, string> = {
  "principal": "Principal/Owner",
  "partner": "Partner",
  "president": "President/CEO",
  "vice president": "VP",
  "vp": "VP",
  "director": "Director",
  "manager": "Manager",
  "engineer": "Engineer",
  "project engineer": "Engineer",
  "sales": "Sales",
  "business development": "Sales",
  "estimating": "Estimating",
  " estimator": "Estimating",
};

class LinkedInManager {
  private connections: Connection[] = [];
  private filePath: string = '';

  async loadConnections(filePath?: string): Promise<void> {
    // Check for CSV in common locations
    if (!filePath) {
      const possiblePaths = [
        '~/Downloads/connections.csv',
        './connections.csv',
        '/Users/alfredgold/Downloads/connections.csv',
      ];
      
      for (const path of possiblePaths) {
        const expanded = path.replace('~', process.env.HOME || '');
        if (existsSync(expanded)) {
          filePath = expanded;
          break;
        }
      }
    }

    if (!filePath || !existsSync(filePath)) {
      console.log(chalk.yellow('\n📋 No connections CSV found.'));
      console.log(chalk.gray('To use this tool:'));
      console.log(chalk.gray('1. Go to LinkedIn → Settings → Get archive of your data'));
      console.log(chalk.gray('2. Download connections CSV'));
      console.log(chalk.gray('3. Place it in ~/Downloads/connections.csv\n'));
      
      const { path } = await inquirer.prompt<{ path: string }>({
        type: 'input',
        name: 'path',
        message: 'Enter path to connections CSV:',
        default: '~/Downloads/connections.csv',
      });
      filePath = path.replace('~', process.env.HOME || '');
    }

    if (!existsSync(filePath)) {
      console.log(chalk.red(`\n❌ File not found: ${filePath}`));
      return;
    }

    this.filePath = filePath;
    const fileContent = readFileSync(filePath, 'utf-8');
    
    // Try to parse as CSV
    try {
      this.connections = parse(fileContent, {
        columns: true,
        skip_empty_lines: true,
      }) as Connection[];
      
      console.log(chalk.green(`\n✅ Loaded ${this.connections.length} connections from ${filePath}`));
    } catch (error) {
      // Create demo data if parse fails
      console.log(chalk.yellow('\n⚠️ Could not parse CSV. Loading demo data...'));
      this.loadDemoData();
    }
  }

  private loadDemoData(): void {
    this.connections = [
      {
        firstName: "John",
        lastName: "Smith",
        company: "Trane Technologies",
        position: "Regional Sales Manager",
        location: "San Francisco, CA",
        industry: "Mechanical Engineering",
        linkedinUrl: "https://linkedin.com/in/johnsmith",
        connectedDate: "2024-01-15",
      },
      {
        firstName: "Sarah",
        lastName: "Chen",
        company: "DPR Construction",
        position: "Project Engineer",
        location: "San Francisco, CA",
        industry: "Construction",
        linkedinUrl: "https://linkedin.com/in/sarahchen",
        connectedDate: "2024-02-20",
      },
      {
        firstName: "Mike",
        lastName: "Johnson",
        company: "Google Data Centers",
        position: "Facilities Manager",
        location: "Mountain View, CA",
        industry: "Technology",
        linkedinUrl: "https://linkedin.com/in/mikejohnson",
        connectedDate: "2024-03-10",
      },
      {
        firstName: "Lisa",
        lastName: "Wong",
        company: "AECOM",
        position: "Senior Mechanical Engineer",
        location: "Oakland, CA",
        industry: "Engineering",
        linkedinUrl: "https://linkedin.com/in/lisawong",
        connectedDate: "2024-04-05",
      },
      {
        firstName: "David",
        lastName: "Brown",
        company: "Daikin Applied",
        position: "Manufacturer Representative",
        location: "San Jose, CA",
        industry: "Manufacturing",
        linkedinUrl: "https://linkedin.com/in/davidbrown",
        connectedDate: "2024-05-12",
      },
      {
        firstName: "Emily",
        lastName: "Davis",
        company: "Kaiser Permanente",
        position: "Facilities Director",
        location: "Oakland, CA",
        industry: "Healthcare",
        linkedinUrl: "https://linkedin.com/in/emilydavis",
        connectedDate: "2024-06-18",
      },
      {
        firstName: "Robert",
        lastName: "Martinez",
        company: "Gilbane Building",
        position: "MEP Superintendent",
        location: "San Francisco, CA",
        industry: "Construction",
        linkedinUrl: "https://linkedin.com/in/robertmartinez",
        connectedDate: "2024-07-22",
      },
    ];
    console.log(chalk.green(`\n✅ Loaded ${this.connections.length} demo connections\n`));
  }

  categorizeConnections(): Map<string, Connection[]> {
    const categorized = new Map<string, Connection[]>();
    
    for (const cat of CATEGORIES) {
      categorized.set(cat.name, []);
    }
    categorized.set("Other", []);

    for (const conn of this.connections) {
      const text = `${conn.company || ''} ${conn.position || ''} ${conn.industry || ''}`.toLowerCase();
      let matched = false;
      
      for (const cat of CATEGORIES) {
        for (const keyword of cat.keywords) {
          if (text.includes(keyword)) {
            categorized.get(cat.name)!.push(conn);
            matched = true;
            break;
          }
        }
        if (matched) break;
      }
      
      if (!matched) {
        categorized.get("Other")!.push(conn);
      }
    }

    return categorized;
  }

  categorizeByRole(): Map<string, Connection[]> {
    const roles = new Map<string, Connection[]>();
    
    for (const conn of this.connections) {
      const position = (conn.position || '').toLowerCase();
      let role = "Other";
      
      for (const [keyword, category] of Object.entries(POSITION_CATEGORIES)) {
        if (position.includes(keyword)) {
          role = category;
          break;
        }
      }
      
      if (!roles.has(role)) {
        roles.set(role, []);
      }
      roles.get(role)!.push(conn);
    }
    
    return roles;
  }

  async searchConnections(): Promise<void> {
    const { query } = await inquirer.prompt<{ query: string }>({
      type: 'input',
      name: 'query',
      message: 'Search connections:',
    });

    const results = this.connections.filter(conn => {
      const text = `${conn.firstName} ${conn.lastName} ${conn.company} ${conn.position} ${conn.location}`.toLowerCase();
      return text.includes(query.toLowerCase());
    });

    console.log(chalk.cyan(`\n📋 Found ${results.length} connections matching "${query}":\n`));
    
    for (const conn of results.slice(0, 10)) {
      this.printConnection(conn);
    }
  }

  async listByCategory(): Promise<void> {
    const categorized = this.categorizeConnections();
    
    // Sort categories by count
    const sorted = [...categorized.entries()]
      .filter(([name, conns]) => conns.length > 0 && name !== "Other")
      .sort((a, b) => b[1].length - a[1].length);

    for (const [category, connections] of sorted) {
      console.log(chalk.cyan(`\n${category} (${connections.length}):`));
      for (const conn of connections.slice(0, 5)) {
        console.log(`  • ${conn.firstName} ${conn.lastName} - ${conn.position} @ ${conn.company}`);
      }
      if (connections.length > 5) {
        console.log(`  ... and ${connections.length - 5} more`);
      }
    }
  }

  async listByRole(): Promise<void> {
    const roles = this.categorizeByRole();
    
    const sorted = [...roles.entries()]
      .sort((a, b) => b[1].length - a[1].length);

    console.log(chalk.cyan('\n👥 Connections by Role:\n'));
    
    for (const [role, connections] of sorted) {
      console.log(`${role}: ${connections.length} connections`);
    }
  }

  async draftOutreach(): Promise<void> {
    const { selectedConnection } = await inquirer.prompt<{ selectedConnection: Connection }>({
      type: 'list',
      name: 'selectedConnection',
      message: 'Select a connection to draft outreach:',
      choices: this.connections.map((conn, i) => ({
        name: `${conn.firstName} ${conn.lastName} - ${conn.position} @ ${conn.company}`,
        value: conn,
      })),
    });

    const companyCategory = this.categorizeConnections().entries().find(
      ([_, conns]) => conns.some(c => c.company === selectedConnection.company)
    )?.[0] || "MEP";

    const templates: Record<string, string> = {
      "MEP Firms": `Hi {firstName},

I noticed you work at {company} and focus on {position}. 

I'm reaching out because I've been building some tools that help MEP engineers automate take-offs and find equivalent equipment faster. Given your role, I think you might find them useful.

Would you have 15 minutes this week for a quick call to see if there's alignment?

Best,
Colton`,

      "Data Centers": `Hi {firstName},

I see you work in data center facilities at {company}. The cooling and HVAC requirements for hyperscale facilities are increasingly complex.

I've been building tools specifically for data center MEP challenges - take-off automation, equipment equivalencies, and compliance checking.

Would 15 minutes this week work for a conversation?

Best,
Colton`,

      "Healthcare": `Hi {firstName},

Healthcare facilities have unique HVAC requirements (ASHRAE 170, infection control, etc.).

I've been building tools that help MEP teams working on healthcare projects navigate specs and compliance more efficiently.

Would you have 15 minutes to explore whether this could be helpful for your team?

Best,
Colton`,

      "default": `Hi {firstName},

Great connecting with you on LinkedIn. I work with {company} in the MEP space and focus on {position}.

I'd love to learn more about what you're working on and explore if there's any way we might be able to help each other.

Would you have time for a coffee chat or quick call?

Best,
Colton`,
    };

    const template = templates[companyCategory] || templates["default"];
    const message = template
      .replace('{firstName}', selectedConnection.firstName)
      .replace('{company}', selectedConnection.company || 'your company')
      .replace('{position}', selectedConnection.position || 'your work');

    console.log(chalk.green('\n📝 Draft Outreach Message:\n'));
    console.log(message);
    
    const { action } = await inquirer.prompt<{ action: string }>({
      type: 'list',
      name: 'action',
      message: 'What would you like to do?',
      choices: [
        'Copy to clipboard',
        'Open LinkedIn message',
        'Save to file',
        'Edit message',
      ],
    });

    if (action === 'Copy to clipboard') {
      // In production, use clipboard API
      writeFileSync('/tmp/outreach.txt', message);
      console.log(chalk.green('\n✅ Saved to /tmp/outreach.txt'));
    } else if (action === 'Open LinkedIn message') {
      if (selectedConnection.linkedinUrl) {
        await open(selectedConnection.linkedinUrl);
      }
    } else if (action === 'Save to file') {
      const filename = `${selectedConnection.firstName}_${selectedConnection.lastName}_outreach.txt`;
      writeFileSync(filename, message);
      console.log(chalk.green(`\n✅ Saved to ${filename}`));
    }
  }

  async generateReport(): Promise<void> {
    const byCategory = this.categorizeConnections();
    const byRole = this.categorizeByRole();

    const report = `# LinkedIn Connection Report
Generated: ${new Date().toISOString()}

## Summary
- Total Connections: ${this.connections.length}
- Categorized: ${this.connections.length}

## By Category
${[...byCategory.entries()]
  .filter(([_, c]) => c.length > 0)
  .sort((a, b) => b[1].length - a[1].length)
  .map(([cat, conns]) => `- ${cat}: ${conns.length}`)
  .join('\n')}

## By Role
${[...byRole.entries()]
  .sort((a, b) => b[1].length - a[1].length)
  .map(([role, conns]) => `- ${role}: ${conns.length}`)
  .join('\n')}

## Top Companies
${this.getTopCompanies(10)
  .map(([company, count]) => `- ${company}: ${count}`)
  .join('\n')}
`;

    const filename = 'connection_report.md';
    writeFileSync(filename, report);
    console.log(chalk.green(`\n✅ Report saved to ${filename}`));
  }

  getTopCompanies(limit: number = 10): [string, number][] {
    const counts = new Map<string, number>();
    
    for (const conn of this.connections) {
      if (conn.company) {
        counts.set(conn.company, (counts.get(conn.company) || 0) + 1);
      }
    }
    
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);
  }

  private printConnection(conn: Connection): void {
    console.log(chalk.white(`\n${chalk.bold(conn.firstName)} ${conn.lastName}`));
    console.log(chalk.gray(`  ${conn.position || 'Unknown position'}`));
    console.log(chalk.gray(`  ${conn.company || 'Unknown company'} • ${conn.location || 'Unknown location'}`));
    if (conn.linkedinUrl) {
      console.log(chalk.cyan(`  ${conn.linkedinUrl}`));
    }
  }

  async showStats(): Promise<void> {
    const byCategory = this.categorizeConnections();
    const topCompanies = this.getTopCompanies(5);

    console.log(chalk.cyan('\n📊 Connection Statistics\n'));
    console.log(`Total Connections: ${this.connections.length}`);
    console.log('\nTop Companies:');
    for (const [company, count] of topCompanies) {
      console.log(`  ${company}: ${count}`);
    }
    console.log('\nCategories:');
    for (const [category, conns] of byCategory) {
      if (conns.length > 0) {
        console.log(`  ${category}: ${conns.length}`);
      }
    }
  }
}

async function main(): Promise<void> {
  console.log(chalk.cyan('\n🔗 LinkedIn Connection Manager\n'));
  console.log(chalk.gray('Manage your network, find opportunities, draft outreach.\n'));

  const manager = new LinkedInManager();

  // Load connections
  await manager.loadConnections();

  if (manager.connections.length === 0) {
    console.log(chalk.yellow('\n⚠️ No connections to manage.'));
    return;
  }

  // Show stats on load
  await manager.showStats();

  while (true) {
    const { action } = await inquirer.prompt<{ action: string }>({
      type: 'list',
      name: 'action',
      message: 'What would you like to do?',
      choices: [
        { name: '🔍 Search connections', value: 'search' },
        { name: '📁 List by category', value: 'category' },
        { name: '👥 List by role', value: 'role' },
        { name: '📝 Draft outreach', value: 'outreach' },
        { name: '📊 Generate report', value: 'report' },
        { name: '🚪 Exit', value: 'exit' },
      ],
    });

    if (action === 'exit') {
      console.log(chalk.green('\n👋 Goodbye!\n'));
      break;
    }

    switch (action) {
      case 'search':
        await manager.searchConnections();
        break;
      case 'category':
        await manager.listByCategory();
        break;
      case 'role':
        await manager.listByRole();
        break;
      case 'outreach':
        await manager.draftOutreach();
        break;
      case 'report':
        await manager.generateReport();
        break;
    }
  }
}

main().catch(console.error);
