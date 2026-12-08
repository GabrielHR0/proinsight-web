export function obterFaixaEsperadaFullerton(testeId: string, sexo?: string, idade?: number): string {
  if (!idade || idade < 60) return '—'
  const isFem = sexo === 'FEMININO'

  // Agrupamento por faixa de idade conforme Rikli & Jones
  if (idade <= 64) {
    if (isFem) {
      if (testeId === 'sentar_levantar') return '12 – 17 rep'
      if (testeId === 'flexao_cotovelo') return '13 – 19 rep'
      if (testeId === 'marcha_estacionaria') return '75 – 107 passos'
      if (testeId === 'sentar_alcancar') return '-0.5 a +5.0 cm'
      if (testeId === 'alcancar_costas') return '-3.0 a +1.5 cm'
      if (testeId === 'levantar_caminhar') return '4.4 a 6.0 s'
    } else {
      if (testeId === 'sentar_levantar') return '14 – 19 rep'
      if (testeId === 'flexao_cotovelo') return '16 – 22 rep'
      if (testeId === 'marcha_estacionaria') return '87 – 115 passos'
      if (testeId === 'sentar_alcancar') return '-2.5 a +4.0 cm'
      if (testeId === 'alcancar_costas') return '-6.5 a 0.0 cm'
      if (testeId === 'levantar_caminhar') return '3.8 a 5.6 s'
    }
  } else if (idade <= 69) {
    if (isFem) {
      if (testeId === 'sentar_levantar') return '11 – 16 rep'
      if (testeId === 'flexao_cotovelo') return '12 – 18 rep'
      if (testeId === 'marcha_estacionaria') return '73 – 107 passos'
      if (testeId === 'sentar_alcancar') return '-0.5 a +4.5 cm'
      if (testeId === 'alcancar_costas') return '-3.5 a +1.5 cm'
      if (testeId === 'levantar_caminhar') return '4.8 a 6.4 s'
    } else {
      if (testeId === 'sentar_levantar') return '12 – 18 rep'
      if (testeId === 'flexao_cotovelo') return '15 – 21 rep'
      if (testeId === 'marcha_estacionaria') return '86 – 116 passos'
      if (testeId === 'sentar_alcancar') return '-3.0 a +3.0 cm'
      if (testeId === 'alcancar_costas') return '-7.5 a -1.0 cm'
      if (testeId === 'levantar_caminhar') return '4.3 a 5.9 s'
    }
  } else if (idade <= 74) {
    if (isFem) {
      if (testeId === 'sentar_levantar') return '10 – 15 rep'
      if (testeId === 'flexao_cotovelo') return '12 – 17 rep'
      if (testeId === 'marcha_estacionaria') return '68 – 101 passos'
      if (testeId === 'sentar_alcancar') return '-1.0 a +4.0 cm'
      if (testeId === 'alcancar_costas') return '-4.0 a +1.0 cm'
      if (testeId === 'levantar_caminhar') return '4.9 a 7.1 s'
    } else {
      if (testeId === 'sentar_levantar') return '12 – 17 rep'
      if (testeId === 'flexao_cotovelo') return '14 – 21 rep'
      if (testeId === 'marcha_estacionaria') return '80 – 110 passos'
      if (testeId === 'sentar_alcancar') return '-3.5 a +2.5 cm'
      if (testeId === 'alcancar_costas') return '-8.0 a -1.0 cm'
      if (testeId === 'levantar_caminhar') return '4.7 a 6.2 s'
    }
  } else if (idade <= 79) {
    if (isFem) {
      if (testeId === 'sentar_levantar') return '10 – 15 rep'
      if (testeId === 'flexao_cotovelo') return '11 – 17 rep'
      if (testeId === 'marcha_estacionaria') return '68 – 100 passos'
      if (testeId === 'sentar_alcancar') return '-1.5 a +3.5 cm'
      if (testeId === 'alcancar_costas') return '-5.0 a +0.5 cm'
      if (testeId === 'levantar_caminhar') return '5.2 a 7.4 s'
    } else {
      if (testeId === 'sentar_levantar') return '11 – 17 rep'
      if (testeId === 'flexao_cotovelo') return '13 – 19 rep'
      if (testeId === 'marcha_estacionaria') return '73 – 109 passos'
      if (testeId === 'sentar_alcancar') return '-4.0 a +2.0 cm'
      if (testeId === 'alcancar_costas') return '-9.0 a -2.0 cm'
      if (testeId === 'levantar_caminhar') return '4.9 a 6.9 s'
    }
  } else if (idade <= 84) {
    if (isFem) {
      if (testeId === 'sentar_levantar') return '9 – 14 rep'
      if (testeId === 'flexao_cotovelo') return '10 – 16 rep'
      if (testeId === 'marcha_estacionaria') return '60 – 90 passos'
      if (testeId === 'sentar_alcancar') return '-2.0 a +3.0 cm'
      if (testeId === 'alcancar_costas') return '-5.5 a 0.0 cm'
      if (testeId === 'levantar_caminhar') return '5.7 a 8.7 s'
    } else {
      if (testeId === 'sentar_levantar') return '10 – 15 rep'
      if (testeId === 'flexao_cotovelo') return '13 – 19 rep'
      if (testeId === 'marcha_estacionaria') return '71 – 103 passos'
      if (testeId === 'sentar_alcancar') return '-5.5 a +1.5 cm'
      if (testeId === 'alcancar_costas') return '-9.5 a -2.5 cm'
      if (testeId === 'levantar_caminhar') return '5.2 a 7.4 s'
    }
  } else if (idade <= 89) {
    if (isFem) {
      if (testeId === 'sentar_levantar') return '8 – 13 rep'
      if (testeId === 'flexao_cotovelo') return '10 – 15 rep'
      if (testeId === 'marcha_estacionaria') return '55 – 85 passos'
      if (testeId === 'sentar_alcancar') return '-2.5 a +2.5 cm'
      if (testeId === 'alcancar_costas') return '-7.0 a -1.0 cm'
      if (testeId === 'levantar_caminhar') return '6.2 a 9.6 s'
    } else {
      if (testeId === 'sentar_levantar') return '8 – 14 rep'
      if (testeId === 'flexao_cotovelo') return '11 – 17 rep'
      if (testeId === 'marcha_estacionaria') return '59 – 91 passos'
      if (testeId === 'sentar_alcancar') return '-5.5 a +1.0 cm'
      if (testeId === 'alcancar_costas') return '-10.0 a -3.0 cm'
      if (testeId === 'levantar_caminhar') return '5.5 a 8.4 s'
    }
  } else {
    // 90+
    if (isFem) {
      if (testeId === 'sentar_levantar') return '4 – 11 rep'
      if (testeId === 'flexao_cotovelo') return '8 – 13 rep'
      if (testeId === 'marcha_estacionaria') return '44 – 72 passos'
      if (testeId === 'sentar_alcancar') return '-4.5 a +1.0 cm'
      if (testeId === 'alcancar_costas') return '-8.0 a -1.0 cm'
      if (testeId === 'levantar_caminhar') return '7.3 a 11.5 s'
    } else {
      if (testeId === 'sentar_levantar') return '7 – 12 rep'
      if (testeId === 'flexao_cotovelo') return '10 – 14 rep'
      if (testeId === 'marcha_estacionaria') return '52 – 86 passos'
      if (testeId === 'sentar_alcancar') return '-6.5 a -0.5 cm'
      if (testeId === 'alcancar_costas') return '-10.5 a -4.0 cm'
      if (testeId === 'levantar_caminhar') return '6.2 a 8.9 s'
    }
  }

  return '—'
}
