const OWNER = 'hsm25plus-glitch';
const REPO = 'mcq-topics';
const API = `https://api.github.com/repos/${OWNER}/${REPO}/contents`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });

  const { password, id } = req.body || {};

  if (!password || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'wrong password' });
  }
  if (!/^[a-z0-9-]{2,60}$/.test(id || '')) {
    return res.status(400).json({ error: 'bad topic id' });
  }

  const H = {
    Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    'Content-Type': 'application/json',
    Accept: 'application/vnd.github+json',
  };

  try {
    // 1. delete the topic file (if it exists)
    const tf = await fetch(`${API}/topics/${id}.json`, { headers: H });
    if (tf.ok) {
      const { sha } = await tf.json();
      const d = await fetch(`${API}/topics/${id}.json`, {
        method: 'DELETE',
        headers: H,
        body: JSON.stringify({ message: `delete topic: ${id}`, sha }),
      });
      if (!d.ok) throw new Error('GitHub: ' + (await d.text()));
    }

    // 2. remove it from topics.json
    const g = await fetch(`${API}/topics.json`, { headers: H });
    const gj = await g.json();
    let list = JSON.parse(Buffer.from(gj.content, 'base64').toString('utf8') || '[]');
    list = list.filter((t) => t.id !== id);

    const p = await fetch(`${API}/topics.json`, {
      method: 'PUT',
      headers: H,
      body: JSON.stringify({
        message: `index: remove ${id}`,
        content: Buffer.from(JSON.stringify(list, null, 2), 'utf8').toString('base64'),
        sha: gj.sha,
      }),
    });
    if (!p.ok) throw new Error('GitHub: ' + (await p.text()));

    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
