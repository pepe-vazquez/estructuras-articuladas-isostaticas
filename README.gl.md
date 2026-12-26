[Castellano](README.md) · **Galego** · [English](README.en.md)

# Estruturas articuladas planas

Aplicación web interactiva para definir estruturas articuladas planas isostáticas e estudar a súa resolución paso a paso: reaccións, método dos nós e método das seccións. Preparouse como ferramenta de aprendizaxe para o estudantado da materia **Fundamentos Físicos para a Arquitectura 1** da Escola Técnica Superior de Arquitectura da Coruña (Universidade da Coruña).

**Abrir a aplicación:** https://pepe-vazquez.github.io/estructuras-articuladas-isostaticas/?lang=gl

É unha web estática: non precisa instalación nin conexión a ningún servidor propio. Funciona en calquera navegador actual, en ordenador, tableta ou móbil, e tamén abrindo `index.html` directamente desde o disco.

## Que permite facer

- **Definir a estrutura no debuxo:** nós, barras, apoios fixos e móbiles (tamén inclinados) e cargas puntuais nos nós, en calquera dirección.
  - Con «Seleccionar», ao premer un elemento ábrese a súa xanela de edición. Os nós, as barras, os apoios e as cargas arrástranse. Os apoios e as cargas xíranse co seu tirador.
  - Imán á grella, ao punto medio das barras, ás perpendiculares e a liñas guía horizontais e verticais polos nós.
  - As cotas edítanse no seu sitio, tecleando ou coa roda do rato. As cotas e os nós pódense bloquear cun cadeado.
  - Selección múltiple, desfacer e refacer, zoom e encadre.
- **Comprobar o isostatismo:** a estrutura clasifícase en directo como isostática, mecanismo, hiperestática (interna ou externamente) ou forma crítica. Tamén se avisa cando está preto dunha configuración inestable.
- **Reaccións e equilibrio global** paso a paso, cun esquema en cada ecuación.
  - Con máis de tres reaccións, a estrutura sepárase pola súa rótula, como nos pórticos triarticulados.
  - Con dúas articulacións interiores, sepárase en tres corpos.
- **Método dos nós:**
  - barras nulas recoñecibles sen calcular;
  - orde de resolución automática, ou escollida polo estudante (tamén o nó inicial);
  - en cada paso, ΣFx = 0 e ΣFy = 0, o despexe e a comprobación;
  - figura do equilibrio do nó e polígono de forzas a escala.
- **Método das seccións:**
  - corte de tres barras escollido no esquema; se o corte non é válido, explícase por que;
  - parte proposta, que se pode cambiar;
  - ecuacións de momentos (Ritter) ou de proxección, con croquis acoutados e comprobación.
- **Resultados:** barras a tracción, a compresión e nulas, con cores, valores e un grosor proporcional ao axial. A táboa de axiais está sincronizada co debuxo.
- **Ocultar resultados para resolver primeiro a man:** vén activado ao abrir. Cada valor descóbrese ao premelo.
- **Exemplos e exames:** exemplos sinxelos, cerchas e estruturas compostas. Tamén cinco exames reais (1988, 1990, 2000, 2015 e 2025), co seu enunciado e aclaracións docentes.
- **A teoría nunha páxina:** oito bloques de consulta rápida con croquis.
- **Gardar, exportar e importar:**
  - «Gardar» deixa a estrutura en «As miñas estruturas» deste navegador.
  - «Exportar» descarga a estrutura actual en SVG ou en JSON, ou unha copia de seguridade de todas as estruturas gardadas. O SVG está a escala 1:100 e en milímetros, con capas de barras, nós, apoios, cargas, cotas e rótulos.
  - «Importar» abre calquera deses ficheiros.
  - Tamén se poden importar estruturas debuxadas en SVG con outros programas. Antes de abrilas móstrase unha vista previa coa escala.
- **PDF do exercicio** (Exportar → Exercicio · PDF): un documento para que o alumnado comprobe un exercicio resolto a man.
  - Contén o enunciado: esquema acoutado, táboa de datos e o que se pide.
  - Engade os apartados da solución que se marquen: reaccións, método dos nós, método das seccións, e táboa de axiais co esquema final. Sen ningún marcado, descárgase só o enunciado.
  - Xérase no propio navegador, no idioma activo, con figuras vectoriais e sempre en cores claras.
- **Tres idiomas:** castelán, galego e inglés, co selector da cabeceira (ES · GL · EN). Ver o apartado «Idiomas».
- **Modo claro e escuro.**

Unidades: m e kN. Os resultados deben revisarse coa documentación da materia dispoñible no campus virtual e no equipo de Teams.

## Idiomas

- A primeira vez, a aplicación ábrese no idioma do navegador: castelán, galego ou inglés. Con outros idiomas, ábrese en inglés. Despois lembra o idioma escollido.
- Pódese ligar directamente a un idioma engadindo `?lang=es`, `?lang=gl` ou `?lang=en` ao enderezo. Por exemplo: https://pepe-vazquez.github.io/estructuras-articuladas-isostaticas/?lang=gl
- Os números escríbense co formato de cada idioma: coma decimal en castelán e galego, punto decimal en inglés.
- Cambiar de idioma non perde o traballo en curso.
- Os ficheiros exportados en calquera idioma ábrense coa aplicación en calquera outro.

**Engadir un idioma novo.** As traducións están en `js/idiomas/`, un ficheiro por idioma. A clave de cada texto é o propio texto en castelán.

1. Copia `gl.js` co código do idioma novo: `pt.js`, `fr.js`…
2. Traduce os valores, nunca as claves.
3. Engade o idioma á lista `IDIOMAS` de `js/i18n.js` e o ficheiro a `index.html`.

`{0}`, `{1}`… son ocos que se enchen con valores. Se falta algunha tradución, móstrase o texto en castelán. `node pruebas/idiomas.test.js` lista os textos que faltan.

## Estrutura do repositorio

| Ficheiro ou cartafol | Contido |
|---|---|
| `index.html` | A páxina e a orde de carga dos scripts |
| `css/estilos.css` | Estilos |
| `js/` | Código: núcleo de cálculo, editor, procedementos docentes, gráficos, ficheiros e PDF, idiomas |
| `datos/ejemplos.js` | Exemplos e exames (só datos) |
| `img/` | Logotipos |
| `docs/` | Notas de desenvolvemento e documentación de cada fase (en castelán) |
| `pruebas/` | Probas automáticas (Node e navegador) |
| `README.md` | Este documento, en castelán |
| `README.gl.md` | Este documento, en galego |
| `README.en.md` | Este documento, en inglés |
| `LICENSE` | Licenza MIT |

O detalle técnico de cada parte está en `docs/desarrollo.md` (en castelán).

## Publicar unha versión nova

1. Sube os ficheiros e os cartafoles da versión nova con **Add file → Upload files**, conservando os cartafoles.
2. Na mensaxe do cambio, indica a versión e as novidades. Por exemplo: `v1.1 – …`.
3. Opcionalmente, crea un **Release** coa etiqueta da versión.

GitHub Pages actualiza a páxina publicada nun ou dous minutos.

## Historial de versións

| Versión | Data | Novidades |
|---|---|---|
| v.07 | Decembro 2026 | Editor da estrutura e motor de cálculo: clasificación, reaccións e axiais |
| v.08 | Decembro 2026 | Representación dos resultados: cores, valores, grosores, táboa e equilibrio global paso a paso |
| v.09 | Decembro 2026 | Método dos nós paso a paso, con barras nulas, figuras do equilibrio e polígono de forzas |
| v.10 | Decembro 2026 | Método das seccións: corte de tres barras, ecuacións de Ritter ou de proxección, e croquis |
| v.11 | Decembro 2026 | Revisión didáctica, gráfica e matemática; elección do nó inicial; estruturas con dúas articulacións interiores |
| v1.0 | Decembro 2026 | Primeira versión completa: «A teoría nunha páxina», exemplo cargado á vista e «Ocultar resultados» xunto ao selector |
| v1.1 | Decembro 2026 | Castelán, galego e inglés; cinco exames reais; «As miñas estruturas», exportar e importar en SVG e JSON; PDF do exercicio; «Ocultar resultados» destacado e activado ao abrir; README nos tres idiomas |
| v1.2 | Decembro 2026 | Os esquemas das ecuacións debuxan as compoñentes x e y das forzas inclinadas e acoutan cada brazo en metros e con dous decimais: a distancia perpendicular se está á vista e, se non, as horizontais e verticais; tamén nas comprobacións, no equilibrio por corpos e nas seccións |

## Probas

```
node pruebas/modelo.test.js        # e o resto dos ficheiros pruebas/*.test.js
node pruebas/editor.e2e.js <ruta a playwright> <ruta a Chrome>
```

## Autoría e créditos

- **Autor:** Pepe Vázquez-Rodríguez, doutor arquitecto, integrado no Grupo de innovación educativa Deseño de Estruturas Arquitectónicas. Profesor titular da área de Estruturas Arquitectónicas da Escola Técnica Superior de Arquitectura, Universidade da Coruña.
- A aplicación desenvolveuse con Claude (Anthropic) como principal desenvolvedor e ChatGPT como supervisor do traballo.
- O método dos nós adaptouse da aplicación «Diagramas de esfuerzos en estructuras isostáticas planas», do mesmo autor. Copiouse e adaptouse sen crear ningunha dependencia entre as dúas aplicacións.

## Licenza

Distribuído baixo a **licenza MIT** (ver `LICENSE`). Permítese copiar, modificar e redistribuír a aplicación libremente, sempre que se manteña o aviso de autoría orixinal.

Os logotipos institucionais que aparecen na aplicación pertencen aos seus respectivos titulares e non están incluídos nesta licenza:

- Departamento de Construcións e Estruturas Arquitectónicas, Civís e Aeronáuticas
- Escola Técnica Superior de Arquitectura
- Universidade da Coruña

O PDF inclúe un subconxunto da fonte **DejaVu Sans**, de licenza libre (Bitstream Vera / DejaVu), que permite incrustala e redistribuíla.
