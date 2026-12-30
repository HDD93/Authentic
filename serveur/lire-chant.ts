// Fonction Supabase "lire-chant" : lit la capture d'écran d'un chant avec Claude.
// Secrets à créer : ANTHROPIC_API_KEY, EMAILS (adresses autorisées, séparées par des virgules),
// et en option MODELE (claude-haiku-5-5 par défaut).
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reponse = (status: number, corps: unknown) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const CONSIGNE = `Ces images sont des captures d'écran d'un chant que la personne ajoute à son carnet personnel.
Recopie fidèlement ce qui est visible, sans rien ajouter ni compléter de mémoire.
Réponds uniquement par un objet JSON {"title":"","author":"","key":"","bpm":"","body":""}.
body : les paroles ligne par ligne, chaque accord entre crochets juste avant la syllabe au-dessus de laquelle il se trouve
(exemple : "[G]Première li[C]gne"), accords en notation anglaise ; les sections sur une ligne à part, comme "Couplet 1:" ou
"Refrain:", séparées par une ligne vide. Ignore les menus, publicités et boutons. Laisse vide un champ absent.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return reponse(405, { code: 'methode' })

  // 1. la personne est-elle connectée et autorisée ?
  const base = Deno.env.get('SUPABASE_URL')!
  const entetes = { apikey: req.headers.get('apikey') ?? '', Authorization: req.headers.get('authorization') ?? '' }
  const qui = await fetch(base + '/auth/v1/user', { headers: entetes })
  if (!qui.ok) return reponse(401, { code: 'connexion' })
  const email = String((await qui.json()).email ?? '').toLowerCase()
  const permis = (Deno.env.get('EMAILS') ?? '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean)
  if (!permis.includes(email)) return reponse(403, { code: 'non_autorise' })

  // 2. les images
  let images: string[]
  try { images = (await req.json()).images } catch { return reponse(400, { code: 'image' }) }
  if (!Array.isArray(images) || !images.length || images.length > 3 ||
      images.some((i) => typeof i !== 'string' || i.length > 3_000_000)) return reponse(400, { code: 'image' })

  // 3. le maximum par jour
  const compte = await fetch(base + '/rest/v1/rpc/compter_lecture', {
    method: 'POST', headers: { ...entetes, 'Content-Type': 'application/json' }, body: '{}',
  })
  if (!compte.ok) return reponse(500, { code: 'compteur' })
  if ((await compte.json()) !== true) return reponse(429, { code: 'limite' })

  // 4. la lecture
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': Deno.env.get('ANTHROPIC_API_KEY') ?? '',
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: Deno.env.get('MODELE') || 'claude-haiku-5-5',
      // la réflexion du modèle compte dans max_tokens : on la limite et on laisse de la marge
      max_tokens: 16000,
      output_config: { effort: 'low' },
      messages: [{
        role: 'user',
        content: [
          ...images.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })),
          { type: 'text', text: CONSIGNE },
        ],
      }],
    }),
  })
  if (!r.ok) {
    console.error(r.status, await r.text())
    return reponse(502, { code: 'ia' })
  }
  const m = await r.json()
  const texte = (m.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('')
  try {
    return reponse(200, JSON.parse(texte.slice(texte.indexOf('{'), texte.lastIndexOf('}') + 1)))
  } catch {
    console.error('réponse illisible', m.stop_reason)
    return reponse(422, { code: 'illisible' })
  }
})
