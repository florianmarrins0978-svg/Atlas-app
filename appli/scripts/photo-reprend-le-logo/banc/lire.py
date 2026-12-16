# Fait lire chaque image par le modèle : la lecture de production (E1) et la
# lecture élargie au logo et au fond (E2). Les réponses se gardent en cache.
import json, sys, os, re, base64, ssl, urllib.request, time, hashlib
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from corpus import CORPUS
B = os.environ.get('BANC', '/tmp/banc-photo-logo').rstrip('/') + '/'
P = B + 'corpus/'
# derrière un mandataire qui signe lui-même (le poste d'un agent), son certificat
CTX = ssl.create_default_context(cafile=os.environ.get('SSL_CERT_FILE') or (os.path.exists('/root/.ccr/ca-bundle.crt') and '/root/.ccr/ca-bundle.crt') or None)
os.makedirs(B + 'cache', exist_ok=True)

# la consigne de production se lit dans le code de l'appli, jamais recopiée
_source = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../src/server/ai/services/lire-allure-devis.ts')).read()
SYSTEME_PROD = re.search(r'const SYSTEME = `([\s\S]*?)`;', _source).group(1)
CONSIGNE_PROD = "Décris l'allure de ce document et rends l'objet JSON demandé."
SYSTEME_ETENDU = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'systeme-etendu.txt')).read()
CONSIGNE_ETENDU = "Regarde ce document et rends l'objet JSON demandé." + os.environ.get('REPETITION', '')

def appeler(modele, systeme, consigne, chemin):
    donnees = open(chemin, 'rb').read()
    mime = 'image/jpeg' if chemin.endswith('.jpg') else 'image/png'
    cle = hashlib.sha256((modele + systeme + consigne).encode() + donnees).hexdigest()[:24]
    fc = B + 'cache/' + cle + '.json'
    if os.path.exists(fc): return json.load(open(fc))
    corps = {
        'model': modele,
        'messages': [
            {'role': 'system', 'content': systeme},
            {'role': 'user', 'content': [
                {'type': 'text', 'text': consigne},
                {'type': 'image_url', 'image_url': {'url': f'data:{mime};base64,' + base64.b64encode(donnees).decode()}},
            ]},
        ],
    }
    if modele.startswith('gpt-5'):
        corps['max_completion_tokens'] = 4000
    else:
        corps['max_tokens'] = 700; corps['temperature'] = 0
    for essai in range(4):
        try:
            req = urllib.request.Request('https://api.openai.com/v1/chat/completions', json.dumps(corps).encode(),
                                         {'Content-Type': 'application/json', 'Authorization': 'Bearer ' + os.environ.get('OPENAI_API_KEY', 'sk-factice')})
            t = time.time()
            r = json.load(urllib.request.urlopen(req, context=CTX, timeout=180))
            res = {'texte': r['choices'][0]['message']['content'], 'duree': round(time.time() - t, 1), 'usage': r.get('usage')}
            json.dump(res, open(fc, 'w'))
            return res
        except Exception as e:
            err = str(e)
            if hasattr(e, 'read'): err += ' ' + e.read().decode()[:300]
            time.sleep(3 * (essai + 1))
    return {'erreur': err}

def images(pages=False):
    if pages:
        dossier = os.environ.get('DOSSIER_PAGES', 'pages')
        for ident in json.load(open(B + 'pages.json')):
            yield ident, B + f'{dossier}/{ident}.jpg'
        return
    for ident, f, attendu, zone, niveau in CORPUS:
        yield ident, P + f
    photos = json.load(open(B + 'photos.json'))
    for nom, e in photos.items():
        yield nom.replace('.jpg', ''), B + 'photos/' + nom

if __name__ == '__main__':
    modeles = sys.argv[1].split(',')
    quoi = sys.argv[2]  # prod | etendu | pages (lecture élargie sur la page redressée)
    taches = []
    for m in modeles:
        for ident, chemin in images(quoi in ('pages', 'prod-pages')):
            if quoi.startswith('prod'): taches.append((m, ident, SYSTEME_PROD, CONSIGNE_PROD, chemin))
            else: taches.append((m, ident, SYSTEME_ETENDU, CONSIGNE_ETENDU, chemin))
    sortie = B + f'reponses-{quoi}{os.environ.get("SUFFIXE", "")}.json'
    tout = json.load(open(sortie)) if os.path.exists(sortie) else {}
    with ThreadPoolExecutor(8) as ex:
        res = list(ex.map(lambda t: (t[0], t[1], appeler(t[0], t[2], t[3], t[4])), taches))
    for m, ident, r in res:
        tout.setdefault(m, {})[ident] = r
        print(m, ident, ('ERREUR ' + r['erreur'][:120]) if 'erreur' in r else r['texte'][:160].replace('\n', ' '))
    json.dump(tout, open(sortie, 'w'), indent=1, ensure_ascii=False)
