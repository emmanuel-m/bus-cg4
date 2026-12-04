# Genera docs/requisiti.xlsx da docs/requisiti.md, per la revisione dell'utente nella colonna «Commenti».
# I commenti già scritti si conservano per id (Rnnn); quelli di voci sparite finiscono nel foglio «Commenti orfani».
# Uso (dalla radice del repo): python scripts/requisiti-xlsx.py
import re
import sys
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill

RADICE = Path(__file__).resolve().parent.parent
MD = RADICE / 'docs' / 'requisiti.md'
XLSX = RADICE / 'docs' / 'requisiti.xlsx'
CAMPI = ['Requisito', 'Perché', 'Scartato', 'Stato']
COLONNE = ['Id', 'Tema', 'Titolo', *CAMPI, 'Commenti']
LARGHEZZE = [7, 16, 30, 60, 45, 40, 30, 40]


def leggi_voci(testo: str) -> list[dict]:
    voci, tema, voce, campo = [], '', None, None
    for riga in testo.splitlines():
        if riga.startswith('## '):
            tema = riga[3:].strip()
        elif m := re.match(r'### (R\d{3}) (.+)', riga):
            voce = {'Id': m[1], 'Tema': tema, 'Titolo': m[2].strip(), **{c: '' for c in CAMPI}}
            voci.append(voce)
            campo = None
        elif voce is not None and (m := re.match(r'- \*\*(\w+):\*\* ?(.*)', riga)) and m[1] in CAMPI:
            campo = m[1]
            voce[campo] = m[2].strip()
        elif voce is not None and campo and riga.strip():
            a_capo = riga.lstrip().startswith('- ') or voce[campo].rsplit('\n', 1)[-1].startswith('- ')
            voce[campo] += ('\n' if a_capo else ' ') + riga.strip()
    for v in voci:
        for c in CAMPI:
            v[c] = v[c].replace('**', '').replace('`', '')
    return voci


def leggi_commenti() -> dict[str, str]:
    if not XLSX.exists():
        return {}
    commenti = {}
    wb = load_workbook(XLSX)
    for nome in ('Requisiti', 'Commenti orfani'):
        if nome not in wb.sheetnames:
            continue
        ws = wb[nome]
        intest = [c.value for c in ws[1]]
        i_id, i_comm = intest.index('Id'), intest.index('Commenti')
        for r in ws.iter_rows(min_row=2, values_only=True):
            if r[i_id] and r[i_comm]:
                commenti[r[i_id]] = r[i_comm]
    return commenti


def main() -> int:
    voci = leggi_voci(MD.read_text(encoding='utf-8'))
    ids = [v['Id'] for v in voci]
    doppi = {i for i in ids if ids.count(i) > 1}
    if doppi:
        print(f'Id ripetuti in requisiti.md: {sorted(doppi)}', file=sys.stderr)
        return 1
    commenti = leggi_commenti()

    wb = Workbook()
    ws = wb.active
    ws.title = 'Requisiti'
    ws.append(COLONNE)
    for v in voci:
        ws.append([v[c] for c in COLONNE[:-1]] + [commenti.get(v['Id'], '')])
    for i, w in enumerate(LARGHEZZE):
        ws.column_dimensions[chr(65 + i)].width = w
    for cella in ws[1]:
        cella.font = Font(bold=True)
        cella.fill = PatternFill('solid', fgColor='DDE6FA')
    for riga in ws.iter_rows(min_row=2):
        for cella in riga:
            cella.alignment = Alignment(wrap_text=True, vertical='top')
    ws['H1'].fill = PatternFill('solid', fgColor='FFF2CC')
    ws.freeze_panes = 'D2'
    ws.auto_filter.ref = ws.dimensions

    orfani = {k: c for k, c in commenti.items() if k not in ids}
    if orfani:
        wo = wb.create_sheet('Commenti orfani')
        wo.append(['Id', 'Commenti'])
        for k, c in orfani.items():
            wo.append([k, c])
    wb.save(XLSX)
    print(f'{XLSX.relative_to(RADICE)}: {len(voci)} voci, {len(commenti) - len(orfani)} commenti conservati'
          + (f', {len(orfani)} orfani' if orfani else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())
