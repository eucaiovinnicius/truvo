const { execSync } = require('child_process');

function run(cmd) {
  return execSync(cmd, { encoding: 'utf8' }).trim();
}

const queryThreads = `query { repository(owner: "eucaiovinnicius", name: "truvo") { pullRequest(number: 5) { reviewThreads(first: 50) { nodes { id isResolved } } } } }`;

const raw = run(`gh api graphql -f query="${queryThreads.replace(/"/g, '\\"')}"`);
const res = JSON.parse(raw);
for (const t of res.data.repository.pullRequest.reviewThreads.nodes) {
  if (!t.isResolved) {
    console.log(`Resolving thread ${t.id}...`);
    const resolveMutation = `mutation { resolveReviewThread(input: { threadId: "${t.id}" }) { thread { isResolved } } }`;
    run(`gh api graphql -f query="${resolveMutation.replace(/"/g, '\\"')}"`);
    console.log(`Resolved.`);
  }
}
