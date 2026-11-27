const { execSync } = require('child_process');

const query = `query { repository(owner: "eucaiovinnicius", name: "truvo") { pullRequest(number: 5) { reviewThreads(first: 50) { nodes { id isResolved path line comments(first: 5) { nodes { author { login } body } } } } } } }`;
const raw = execSync(`gh api graphql -f query="${query.replace(/"/g, '\\"')}"`, { encoding: 'utf8' });
const res = JSON.parse(raw);
const threads = res.data.repository.pullRequest.reviewThreads.nodes.filter(t => !t.isResolved);
for (const t of threads) {
  console.log('=== THREAD ' + t.id + ' on ' + t.path + ':' + t.line + ' ===');
  for (const c of t.comments.nodes) {
    console.log(c.author.login + ':\n' + c.body + '\n');
  }
}
