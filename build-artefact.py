# -*- coding: utf-8 -*-
"""Assemble la version publiable : un seul fichier HTML autonome.

Le projet local reste la source (index.html + assets/). Ce script recopie
le corps de la page, la feuille de style et le script dans un fichier unique,
sans <!doctype>/<html>/<head>/<body> : la plateforme fournit cette enveloppe.

    python build-artefact.py
"""
import io
import os
import re

RACINE = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(RACINE, 'artefact', 'carnet.html')


def lire(chemin):
    with io.open(os.path.join(RACINE, chemin), encoding='utf-8') as f:
        return f.read()


def main():
    page = lire('index.html')
    # La porte (assets/porte.*) passe avant l'application : elle décide de
    # ce qui s'affiche avant que celle-ci ne démarre.
    css = '\n'.join([lire('assets/styles.css'), lire('assets/porte.css')])
    js = '\n'.join([lire('assets/porte.js'), lire('assets/app.js')])

    corps = re.search(r'<body>(.*)</body>', page, re.S)
    if not corps:
        raise SystemExit('Balise <body> introuvable dans index.html')
    corps = corps.group(1)

    # Le script est reinjecte en ligne : on retire la balise externe.
    for balise in ('<script src="assets/porte.js"></script>', '<script src="assets/app.js"></script>'):
        corps = corps.replace(balise, '')
    corps = corps.strip()

    for marqueur, fichier in (('</style>', 'assets/styles.css + porte.css'),
                              ('</script>', 'assets/porte.js + app.js')):
        source = css if marqueur == '</style>' else js
        if marqueur in source:
            raise SystemExit('%s contient %s : impossible de l\'inliner tel quel.'
                             % (fichier, marqueur))

    html = (
        u'<title>Carnet de prédication</title>\n'
        u'<style>\n%s\n</style>\n\n'
        u'%s\n\n'
        u'<script>\n%s\n</script>\n'
    ) % (css, corps, js)

    dossier = os.path.dirname(SORTIE)
    if not os.path.isdir(dossier):
        os.makedirs(dossier)
    with io.open(SORTIE, 'w', encoding='utf-8') as f:
        f.write(html)

    print('%s ecrit : %.1f ko' % (os.path.relpath(SORTIE, RACINE), len(html.encode('utf-8')) / 1024.0))


if __name__ == '__main__':
    main()
