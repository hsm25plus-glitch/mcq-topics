const OWNER = 'hsm25plus-glitch';
const REPO = 'mcq-topics';
const API = `https://api.github.com/repos/${OWNER}/${REPO}/contents`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });

  const { password, id, title, questions } = req.body || {};

  if (!password || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'wrong password' });
  }
  if (!/^[a-z0-9-]{2,60}$/.test(id || '')) {
    return res.status(400).json({ error: 'topic id must be lowercase letters, numbers and dashes' });
  }
  if (!Array.isArray(questions) || questions.length === 0) {
    return res.status(400).json({ error: 'questions must be a non-empty list' });
  }

  const H = {
    Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    'Content-Type': 'application/json',
    Accept: 'application/vnd.github+json',
  };

  async function putFile(path, text, message) {
    let sha;
    const g = await fetch(`${API}/${path}`, { headers: H });
    if (g.ok) sha = (await g.json()).sha;
    const r = await fetch(`${API}/${path}`, {
      method: 'PUT',
      headers: H,
      body: JSON.stringify({
        message,
        content: Buffer.from(text, 'utf8').toString('base64'),
        sha,
      }),
    });
    if (!r.ok) throw new Error('GitHub: ' + (await r.text()));
  }

  try {
    await putFile(`topics/${id}.json`, JSON.stringify({ id, title, questions }, null, 2), `topic: ${id}`);

    const g = await fetch(`${API}/topics.json`, { headers: H });
    const gj = await g.json();
    let list = JSON.parse(Buffer.from(gj.content, 'base64').toString('utf8') || '[]');
    list = list.filter((t) => t.id !== id);
    list.push({ id, title, count: questions.length });
    await putFile('topics.json', JSON.stringify(list, null, 2), `index: ${id}`);

    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
