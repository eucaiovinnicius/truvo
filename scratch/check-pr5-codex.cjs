const { execSync } = require('child_process');

function run(cmd) {
  return execSync(cmd, { encoding: 'utf8' }).trim();
}

console.log('=== PR #5 Checks ===');
try {
  console.log(run('gh pr checks 5'));
} catch (e) {
  console.log(e.stdout || e.message);
}

console.log('\n=== PR #5 Reviews & Comments ===');
const queryReviews = `query { repository(owner: "eucaiovinnicius", name: "truvo") { pullRequest(number: 5) { headRefOid state mergeable reviews(last: 10) { nodes { author { login } state submittedAt commit { oid } body } } comments(last: 5) { nodes { id author { login } body createdAt reactions(first: 10) { nodes { content user { login } } } } } reviewThreads(first: 50) { nodes { id isResolved path line comments(first: 5) { nodes { author { login } body } } } } } } }`;

const raw = run(`gh api graphql -f query="${queryReviews.replace(/"/g, '\\"')}"`);
const res = JSON.parse(raw);
const pr = res.data.repository.pullRequest;
console.log(`Head SHA: ${pr.headRefOid}`);
console.log(`Mergeable: ${pr.mergeable}`);
console.log(`Reviews count: ${pr.reviews.nodes.length}`);
for (const rev of pr.reviews.nodes) {
  console.log(`- Review by ${rev.author.login} on ${rev.commit.oid} at ${rev.submittedAt}: ${rev.state}`);
  if (rev.body) console.log(`  Body: ${rev.body.slice(0, 150)}...`);
}

console.log('\nComments with reactions:');
for (const c of pr.comments.nodes) {
  const rx = c.reactions.nodes.map(r => `${r.user.login}:${r.content}`).join(', ');
  console.log(`- [${c.createdAt}] ${c.author.login}: "${c.body.trim()}" | Reactions: [${rx}]`);
}

const unresolved = pr.reviewThreads.nodes.filter(t => !t.isResolved);
console.log(`\nUnresolved threads count: ${unresolved.length}`);
for (const t of unresolved) {
  console.log(`- Thread ${t.id} on ${t.path}:${t.line}`);
  for (const c of t.comments.nodes) {
    console.log(`    ${c.author.login}: ${c.body.slice(0, 120)}...`);
  }
}

