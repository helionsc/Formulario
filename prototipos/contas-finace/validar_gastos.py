"""Contrato do painel Gastos. Montantes são centavos inteiros."""
import math
import re


def validar_gastos(dados):
    def exigir(condicao):
        if not condicao:
            raise ValueError("Gastos inválidos")

    def campos(obj, nomes):
        exigir(isinstance(obj, dict) and obj.keys() <= set(nomes.split()))

    def texto(t):
        return isinstance(t, str) and t.strip() and len(t.encode('utf-16-le')) <= 90 and not re.search(r'[\x00-\x1f]', t)

    def mes(m):
        return isinstance(m, str) and re.fullmatch(r'20[0-9]{2}-(?:0[1-9]|1[0-2])', m)

    def dinheiro(v):
        return type(v) is int and 0 <= v <= 99_999_999_900

    def taxa(v):
        return type(v) in (int, float) and math.isfinite(v) and 0 <= v <= 1000

    def ativo(c, m):
        return c['inicio'] <= m and (c.get('fim') is None or c['fim'] >= m)

    ids = set()
    cartoes = {}

    def cadastro(x, extras):
        campos(x, 'id nome inicio fim ' + extras)
        exigir(re.fullmatch(r'[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}', x['id']))
        exigir(x['id'] not in ids and texto(x['nome']) and mes(x['inicio']))
        exigir(x.get('fim') is None or (mes(x['fim']) and x['fim'] >= x['inicio']))
        ids.add(x['id'])

    campos(dados, 'cartoes fixos meses')
    exigir(isinstance(dados['cartoes'], list) and len(dados['cartoes']) <= 200)
    exigir(isinstance(dados['fixos'], list) and len(dados['fixos']) <= 5000)
    exigir(isinstance(dados['meses'], dict))
    for c in dados['cartoes']:
        cadastro(c, 'banco taxa')
        exigir(texto(c['banco']) and taxa(c['taxa']))
        cartoes[c['id']] = c

    for f in dados['fixos']:
        cadastro(f, 'valor cartao')
        exigir(dinheiro(f['valor']) and f['valor'] > 0)
        if f['cartao'] is not None:
            c = cartoes[f['cartao']]
            exigir(ativo(c, f['inicio']))
            exigir(c.get('fim') is None or (f.get('fim') and c['fim'] >= f['fim']))

    for m, d in dados['meses'].items():
        campos(d, 'renda outros faturas pausados rendaSeguinte semRenda')
        exigir(mes(m) and (d['renda'] is None or dinheiro(d['renda'])) and dinheiro(d['outros']))
        exigir(isinstance(d['faturas'], dict))
        if d.get('rendaSeguinte') is not None:
            exigir(dinheiro(d['rendaSeguinte']))
        if 'semRenda' in d:
            exigir(d['semRenda'] is True and d['renda'] is None)
        pausados = d.get('pausados', [])
        exigir(isinstance(pausados, list) and len(pausados) <= len(cartoes))
        exigir(len(set(pausados)) == len(pausados))
        for chave in pausados:
            exigir(ativo(cartoes[chave], m) and chave not in d['faturas'])
        for chave, f in d['faturas'].items():
            campos(f, 'valor taxa dolar')
            exigir(ativo(cartoes[chave], m) and dinheiro(f['valor']) and taxa(f['taxa']))
            exigir(f['dolar'] is None or (taxa(f['dolar']) and f['dolar'] >= .01))
