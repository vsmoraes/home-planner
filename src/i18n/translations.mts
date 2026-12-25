// Canonical English message -> Spanish (Spain) -> Portuguese (Brazil).
// Keep domain identifiers, dimensions, and stored project names independent of language.
const messages = `
Language|Idioma|Idioma
Project properties|Propiedades del proyecto|Propriedades do projeto
Project menu|Menú del proyecto|Menu do projeto
Project files|Archivos del proyecto|Arquivos do projeto
Project|Proyecto|Projeto
Rename project|Renombrar proyecto|Renomear projeto
Project name|Nombre del proyecto|Nome do projeto
Saved locally|Guardado en este dispositivo|Salvo neste dispositivo
Not saved — export JSON|Sin guardar — exporta JSON|Não salvo — exporte JSON
Home Planner — Floor plan editor|Home Planner — Editor de planos|Home Planner — Editor de plantas
Draw accurate residential floor plans on mobile and desktop.|Dibuja planos residenciales precisos en móvil y ordenador.|Desenhe plantas residenciais precisas no celular e computador.
Ground floor|Planta baja|Térreo
2D plan|Plano 2D|Planta 2D
3D view|Vista 3D|Vista 3D
3D interior design|Diseño de interiores 3D|Design de interiores 3D
Interior design|Diseño de interiores|Design de interiores
Preparing model…|Preparando el modelo…|Preparando o modelo…
Preparing 3D renderer…|Preparando la vista 3D…|Preparando a visualização 3D…
3D is unavailable on this device. Return to 2D to edit your plan.|3D no está disponible en este dispositivo. Vuelve a 2D para editar tu plano.|O 3D não está disponível neste dispositivo. Volte ao 2D para editar sua planta.
Undo|Deshacer|Desfazer
Redo|Rehacer|Refazer
Undo (Ctrl+Z)|Deshacer (Ctrl+Z)|Desfazer (Ctrl+Z)
Redo (Ctrl+Shift+Z)|Rehacer (Ctrl+Mayús+Z)|Refazer (Ctrl+Shift+Z)
Export|Exportar|Exportar
Add objects|Añadir objetos|Adicionar objetos
Add furniture, appliances and fixtures|Añadir muebles, electrodomésticos y accesorios|Adicionar móveis, eletrodomésticos e acessórios
Help|Ayuda|Ajuda
Editor help|Ayuda del editor|Ajuda do editor
Tools|Herramientas|Ferramentas
Drawing tools|Herramientas de dibujo|Ferramentas de desenho
More drawing tools|Más herramientas de dibujo|Mais ferramentas de desenho
More|Más|Mais
Build|Construcción|Construção
Annotate & navigate|Anotar y navegar|Anotar e navegar
Select|Seleccionar|Selecionar
Select an element|Selecciona un elemento|Selecione um elemento
Wall|Pared|Parede
Door|Puerta|Porta
Window|Ventana|Janela
Column|Pilar|Pilar
Label|Etiqueta|Rótulo
Measure|Medir|Medir
Pan|Desplazar|Deslocar
Dimension|Medida|Medida
Cutout|Hueco|Abertura
Element|Elemento|Elemento
Tap a wall, door, window or column to edit its dimensions.|Toca una pared, puerta, ventana o pilar para editar sus dimensiones.|Toque em uma parede, porta, janela ou pilar para editar suas dimensões.
Tap to select, then drag to move. Shift bypasses magnets. Open Properties for details.|Toca para seleccionar y arrastra para mover. Mayús desactiva los imanes. Abre Propiedades para ver detalles.|Toque para selecionar e arraste para mover. Shift desativa os ímãs. Abra Propriedades para ver detalhes.
Draw clear wall lengths. Hold Shift for horizontal or vertical walls; junctions are added automatically.|Dibuja paredes con longitudes interiores. Mantén Mayús para trazos horizontales o verticales; las uniones se añaden automáticamente.|Desenhe paredes com comprimentos internos. Segure Shift para traços horizontais ou verticais; as junções são adicionadas automaticamente.
Tap a wall to add a door. Width, position and swing are editable.|Toca una pared para añadir una puerta. Edita el ancho, la posición y el giro.|Toque em uma parede para adicionar uma porta. Edite a largura, posição e abertura.
Tap a wall to add a window opening.|Toca una pared para añadir una ventana.|Toque em uma parede para adicionar uma janela.
Tap a position to place a structural column.|Toca una posición para colocar un pilar estructural.|Toque em uma posição para inserir um pilar estrutural.
Tap a room to place a label, then edit its name.|Toca una habitación para colocar una etiqueta y editar su nombre.|Toque em um cômodo para inserir um rótulo e editar seu nome.
Tap two points to measure between wall faces.|Toca dos puntos para medir entre caras de paredes.|Toque em dois pontos para medir entre faces das paredes.
Drag the plan to move the viewport. Pinch or use zoom controls.|Arrastra el plano para desplazarlo. Pellizca o usa los controles de zoom.|Arraste a planta para deslocá-la. Use o gesto de pinça ou os controles de zoom.
Plans are stored on this device.|Los planos se guardan en este dispositivo.|As plantas são salvas neste dispositivo.
Object catalog|Catálogo de objetos|Catálogo de objetos
Object categories|Categorías de objetos|Categorias de objetos
Change catalog height|Cambiar altura del catálogo|Alterar altura do catálogo
Change properties height|Cambiar altura de propiedades|Alterar altura das propriedades
Close object catalog|Cerrar catálogo de objetos|Fechar catálogo de objetos
Close interior properties|Cerrar propiedades de interior|Fechar propriedades de interior
Close properties|Cerrar propiedades|Fechar propriedades
Expand|Ampliar|Expandir
Collapse|Reducir|Recolher
More details|Más detalles|Mais detalhes
Interior properties|Propiedades de interior|Propriedades de interior
Properties|Propiedades|Propriedades
INSPECTOR|INSPECTOR|INSPETOR
Measurement system|Sistema de medidas|Sistema de medidas
Metric|Métrico|Métrico
Imperial|Imperial|Imperial
Appearance|Apariencia|Aparência
System|Sistema|Sistema
Light|Claro|Claro
Dark|Oscuro|Escuro
No elements|Sin elementos|Sem elementos
Ready|Listo|Pronto
Scale accurate · millimetre geometry|Escala precisa · geometría en milímetros|Escala precisa · geometria em milímetros
Internal dimensions · wall thickness excluded|Medidas interiores · sin grosor de pared|Medidas internas · sem espessura das paredes
Edit floor plans in 2D · finishes and cutouts in 3D|Edita planos en 2D · acabados y huecos en 3D|Edite plantas em 2D · acabamentos e aberturas em 3D
Floor plan workspace|Área de planos|Área de plantas
Editable floor plan canvas|Plano editable|Planta editável
Floor plan view|Vista del plano|Vista da planta
Mobile editor tools|Herramientas del editor móvil|Ferramentas do editor móvel
Toggle grid|Mostrar u ocultar cuadrícula|Mostrar ou ocultar grade
Toggle snapping|Activar o desactivar ajuste magnético|Ativar ou desativar encaixe magnético
Toggle dimensions|Mostrar u ocultar medidas|Mostrar ou ocultar medidas
Grid|Cuadrícula|Grade
Snap|Imanes|Ímãs
Dimensions|Dimensiones|Dimensões
Fit to plan|Ajustar al plano|Enquadrar planta
Zoom in|Acercar|Aproximar
Zoom out|Alejar|Afastar
Zoom in in 3D|Acercar en 3D|Aproximar em 3D
Zoom out in 3D|Alejar en 3D|Afastar em 3D
Automatic cutaway walls|Ocultar paredes automáticamente|Ocultar paredes automaticamente
Top view|Vista superior|Vista superior
Reset camera|Restablecer cámara|Redefinir câmera
Select a surface · drag to orbit · Shift + drag empty space to pan|Selecciona una superficie · arrastra para orbitar · Mayús + arrastra en vacío para desplazar|Selecione uma superfície · arraste para orbitar · Shift + arraste no vazio para deslocar
Tap to select · drag elsewhere to orbit|Toca para seleccionar · arrastra fuera para orbitar|Toque para selecionar · arraste fora para orbitar
Add furniture or return to 2D to draw walls|Añade muebles o vuelve a 2D para dibujar paredes|Adicione móveis ou volte ao 2D para desenhar paredes
Interactive 3D interior editor. Tap to select, then drag selected movable objects. Drag elsewhere to orbit; pinch or scroll to zoom.|Editor de interiores 3D. Toca para seleccionar y arrastra objetos seleccionados. Arrastra fuera para orbitar; pellizca o usa la rueda para acercar.|Editor de interiores 3D. Toque para selecionar e arraste objetos selecionados. Arraste fora para orbitar; use pinça ou rolagem para ampliar.
Contextual object actions|Acciones del objeto|Ações do objeto
Move|Mover|Mover
Rotate|Girar|Girar
Resize|Redimensionar|Redimensionar
Move object|Mover objeto|Mover objeto
Rotate object|Girar objeto|Girar objeto
Resize object|Redimensionar objeto|Redimensionar objeto
Adjust elevation|Ajustar elevación|Ajustar elevação
Height|Altura|Altura
Copy|Copiar|Copiar
Duplicate|Duplicar|Duplicar
Duplicate object|Duplicar objeto|Duplicar objeto
Lock|Bloquear|Bloquear
Unlock|Desbloquear|Desbloquear
Locked|Bloqueado|Bloqueado
Lock proportions|Bloquear proporciones|Bloquear proporções
Material|Material|Material
Color|Color|Cor
Focus room|Aislar habitación|Isolar cômodo
Add cutout|Añadir hueco|Adicionar abertura
Delete|Eliminar|Excluir
Delete selection|Eliminar selección|Excluir seleção
Delete furniture|Eliminar mueble|Excluir móvel
Remove cutout|Eliminar hueco|Remover abertura
Deselect|Deseleccionar|Desmarcar
Precision|Precisión|Precisão
Precision tools|Herramientas de precisión|Ferramentas de precisão
Close precision tools|Cerrar herramientas de precisión|Fechar ferramentas de precisão
Clearances|Distancias libres|Distâncias livres
Multi-select|Selección múltiple|Seleção múltipla
Multi-select off|Selección múltiple desactivada|Seleção múltipla desativada
Room focus|Aislar habitación|Isolar cômodo
All rooms|Todas las habitaciones|Todos os cômodos
Find object|Buscar objeto|Localizar objeto
Choose an object|Elige un objeto|Escolha um objeto
Choose a room|Elige una habitación|Escolha um cômodo
Group|Agrupar|Agrupar
Ungroup|Desagrupar|Desagrupar
Align selected|Alinear selección|Alinhar seleção
Left|Izquierda|Esquerda
Right|Derecha|Direita
Center X|Centro X|Centro X
Center Y|Centro Y|Centro Y
Top|Arriba|Acima
Bottom|Abajo|Abaixo
Nudge left|Mover a la izquierda|Mover à esquerda
Nudge right|Mover a la derecha|Mover à direita
Nudge up|Mover arriba|Mover para cima
Nudge down|Mover abajo|Mover para baixo
New object|Nuevo objeto|Novo objeto
Locate selected object|Localizar objeto seleccionado|Localizar objeto selecionado
Locate|Localizar|Localizar
Selected element|Elemento seleccionado|Elemento selecionado
Selection|Selección|Seleção
Object transform handles|Controles de transformación|Controles de transformação
Change object elevation|Cambiar elevación del objeto|Alterar elevação do objeto
Resize depth|Cambiar profundidad|Alterar profundidade
Resize height|Cambiar altura|Alterar altura
Resize opposite corner|Redimensionar esquina opuesta|Redimensionar canto oposto
Resize width|Cambiar ancho|Alterar largura
Resize width and depth|Cambiar ancho y profundidad|Alterar largura e profundidade
Rotate selected object|Girar objeto seleccionado|Girar objeto selecionado
Drawing setup|Configuración de dibujo|Configuração de desenho
Grid spacing|Espaciado de cuadrícula|Espaçamento da grade
Show grid|Mostrar cuadrícula|Mostrar grade
Drawing grid & movement magnets|Cuadrícula e imanes de movimiento|Grade e ímãs de movimento
Wall dimensions|Medidas de paredes|Medidas das paredes
Wall defaults|Valores predeterminados de paredes|Padrões de paredes
Wall thickness|Grosor de pared|Espessura da parede
Wall / column height|Altura de pared / pilar|Altura da parede / pilar
Plan summary|Resumen del plano|Resumo da planta
Walls|Paredes|Paredes
Doors|Puertas|Portas
Windows|Ventanas|Janelas
Columns|Pilares|Pilares
Cutouts|Huecos|Aberturas
Furniture|Muebles|Móveis
Internal room areas|Superficies interiores|Áreas internas
Internal room measurements|Medidas interiores de habitaciones|Medidas internas dos cômodos
Geometry|Geometría|Geometria
Clear length|Longitud libre|Comprimento livre
Length|Longitud|Comprimento
Angle|Ángulo|Ângulo
Thickness|Grosor|Espessura
Width|Ancho|Largura
Depth|Profundidad|Profundidade
Structural centreline|Eje estructural|Eixo estrutural
Junctions|Uniones|Junções
Start allowance|Extensión inicial|Extensão inicial
End allowance|Extensión final|Extensão final
Inner wall face|Cara interior de pared|Face interna da parede
Start point (centreline)|Punto inicial (eje)|Ponto inicial (eixo)
End point (centreline)|Punto final (eje)|Ponto final (eixo)
Start X|Inicio X|Início X
Start Y|Inicio Y|Início Y
End X|Fin X|Fim X
End Y|Fin Y|Fim Y
Opening size|Tamaño del hueco|Tamanho da abertura
Opening defaults|Valores predeterminados de huecos|Padrões de aberturas
Sill height|Altura del alféizar|Altura do peitoril
Position|Posición|Posição
Centre from wall start|Centro desde el inicio de la pared|Centro desde o início da parede
Door swing|Apertura de puerta|Abertura da porta
Hinge side|Lado de bisagra|Lado da dobradiça
Wall start|Inicio de pared|Início da parede
Wall end|Fin de pared|Fim da parede
Swing direction|Sentido de apertura|Sentido de abertura
Side A|Lado A|Lado A
Side B|Lado B|Lado B
Rotation|Rotación|Rotação
Centre X|Centro X|Centro X
Centre Y|Centro Y|Centro Y
Room label|Etiqueta de habitación|Rótulo do cômodo
Name|Nombre|Nome
X position|Posición X|Posição X
Y position|Posición Y|Posição Y
Measurement|Medición|Medição
Actions|Acciones|Ações
Draw wall|Dibujar pared|Desenhar parede
Exact placement|Colocación precisa|Posicionamento exato
Add wall|Añadir pared|Adicionar parede
Column defaults|Valores predeterminados de pilares|Padrões de pilares
Room area|Superficie de habitación|Área do cômodo
Internal floor area|Superficie interior|Área interna
Pattern|Patrón|Padrão
Pattern repeat|Repetición del patrón|Repetição do padrão
Pattern angle (°)|Ángulo del patrón (°)|Ângulo do padrão (°)
Wall color|Color de pared|Cor da parede
Column color|Color de pilar|Cor do pilar
Finish|Acabado|Acabamento
Wall face|Cara de pared|Face da parede
Face A|Cara A|Face A
Face B|Cara B|Face B
Copy current finish to room|Copiar acabado a habitación|Copiar acabamento para cômodo
Openings|Huecos|Aberturas
Wall cutout|Hueco en pared|Abertura na parede
Height above floor|Altura sobre el suelo|Altura acima do piso
Shape|Forma|Forma
Rectangle|Rectángulo|Retângulo
Arch|Arco|Arco
Elevation|Elevación|Elevação
Placement|Colocación|Posicionamento
Rotation (°)|Rotación (°)|Rotação (°)
Furniture material|Material del mueble|Material do móvel
Custom color|Color personalizado|Cor personalizada
Floor-standing|De suelo|Apoiados no piso
Wall-mounted|De pared|Fixado na parede
Suspended|Suspendido|Suspenso
Built-in|Empotrado|Embutido
Floor-standing · elevation locked|De suelo · elevación bloqueada|Apoiado no piso · elevação bloqueada
Existing elevation preserved · fixed mounting|Elevación conservada · montaje fijo|Elevação preservada · montagem fixa
Locked object|Objeto bloqueado|Objeto bloqueado
Oak hardwood|Parquet de roble|Madeira de carvalho
Laminate|Laminado|Laminado
Ceramic tile|Baldosa cerámica|Piso cerâmico
Marble|Mármol|Mármore
Concrete|Hormigón|Concreto
Carpet|Moqueta|Carpete
Matte paint|Pintura mate|Tinta fosca
Satin paint|Pintura satinada|Tinta acetinada
Textured plaster|Yeso texturizado|Reboco texturizado
Painted brick|Ladrillo pintado|Tijolo pintado
Wood|Madera|Madeira
Fabric|Tela|Tecido
Leather|Cuero|Couro
Metal|Metal|Metal
Glass|Vidrio|Vidro
Stone|Piedra|Pedra
Ceramic|Cerámica|Cerâmica
Plastic|Plástico|Plástico
Painted finish|Acabado pintado|Acabamento pintado
Search objects|Buscar objetos|Buscar objetos
Bed, oven, sink…|Cama, horno, fregadero…|Cama, forno, pia…
Clear object search|Borrar búsqueda|Limpar busca
Show all objects|Mostrar todos los objetos|Mostrar todos os objetos
All|Todos|Todos
Bedroom|Dormitorio|Quarto
Kitchen|Cocina|Cozinha
Living room|Salón|Sala de estar
Dining room|Comedor|Sala de jantar
Home office|Despacho|Escritório
Bathroom|Baño|Banheiro
Laundry|Lavadero|Lavanderia
Lighting|Iluminación|Iluminação
Decoration|Decoración|Decoração
Room|Habitación|Cômodo
Primary bedroom|Dormitorio principal|Quarto principal
Bedroom 2|Dormitorio 2|Quarto 2
Main bathroom|Baño principal|Banheiro principal
Shower room|Baño con ducha|Banheiro com chuveiro
Entrance hall|Recibidor|Hall de entrada
Bath|Baño|Banheiro
Living / kitchen|Salón / cocina|Sala / cozinha
Cancel|Cancelar|Cancelar
Save name|Guardar nombre|Salvar nome
Close dialog|Cerrar diálogo|Fechar diálogo
Load example plan?|¿Cargar plano de ejemplo?|Carregar planta de exemplo?
Start a blank floor plan?|¿Crear un plano vacío?|Criar uma planta vazia?
Explore a fully furnished 100 m² home with two bedrooms, two bathrooms, a home office, an open living and kitchen area, and laundry.|Explora una vivienda amueblada de 100 m² con dos dormitorios, dos baños, despacho, salón y cocina abiertos y lavadero.|Explore uma casa mobiliada de 100 m² com dois quartos, dois banheiros, escritório, sala e cozinha integradas e lavanderia.
Your current plan stays saved on this device. Export its JSON if you want a portable backup.|Tu plano actual permanece guardado en este dispositivo. Exporta el JSON para una copia portátil.|Sua planta atual permanece salva neste dispositivo. Exporte o JSON para uma cópia portátil.
Export current|Exportar actual|Exportar atual
Load example|Cargar ejemplo|Carregar exemplo
Create blank plan|Crear plano vacío|Criar planta vazia
New blank plan|Nuevo plano vacío|Nova planta vazia
Start with an empty drawing|Comenzar con un dibujo vacío|Começar com um desenho vazio
Open JSON file|Abrir archivo JSON|Abrir arquivo JSON
Restore a saved floor plan|Restaurar un plano guardado|Restaurar uma planta salva
Explore a fully furnished 100 m² home with eight spaces|Explora una vivienda amueblada de 100 m² con ocho espacios|Explore uma casa mobiliada de 100 m² com oito ambientes
Change the current project name|Cambiar el nombre del proyecto actual|Alterar o nome do projeto atual
Saved on this device|Guardado en este dispositivo|Salvo neste dispositivo
Untitled plan|Plano sin título|Planta sem título
Open floor plan?|¿Abrir plano?|Abrir planta?
Open|Abrir|Abrir
? Your existing plan remains saved on this device.|? Tu plano actual permanece guardado en este dispositivo.|? Sua planta atual permanece salva neste dispositivo.
Open plan|Abrir plano|Abrir planta
Export floor plan|Exportar plano|Exportar planta
Editable JSON|JSON editable|JSON editável
Keep every element and exact dimension|Conservar todos los elementos y medidas exactas|Manter todos os elementos e medidas exatas
Vector drawing (SVG)|Dibujo vectorial (SVG)|Desenho vetorial (SVG)
Scalable drawing for sharing or further work|Dibujo escalable para compartir o seguir editando|Desenho escalável para compartilhar ou continuar editando
Print / Save PDF|Imprimir / Guardar PDF|Imprimir / Salvar PDF
Print the current plan from your browser|Imprimir el plano actual desde el navegador|Imprimir a planta atual pelo navegador
Using the floor plan editor|Cómo usar el editor de planos|Como usar o editor de plantas
Walls:|Paredes:|Paredes:
Doors & windows:|Puertas y ventanas:|Portas e janelas:
Columns:|Pilares:|Pilares:
Navigation:|Navegación:|Navegação:
Precision:|Precisión:|Precisão:
Save:|Guardar:|Salvar:
tap the start and end, or drag between points. Walls snap to existing endpoints or wall centrelines. Overlapping runs are rejected. Room measurements are taken between inner wall faces; exact wall placement uses clear length. New junctions automatically extend free wall ends. Hold Shift for a horizontal or vertical wall. Structural centreline coordinates remain available in Properties.|toca el inicio y el final o arrastra entre puntos. Las paredes se ajustan a extremos existentes o ejes. No se permiten superposiciones. Las medidas se toman entre caras interiores; la colocación exacta usa la longitud libre. Las uniones extienden automáticamente los extremos libres. Mantén Mayús para una pared horizontal o vertical. Las coordenadas del eje están en Propiedades.|toque no início e no fim ou arraste entre pontos. As paredes encaixam em extremidades existentes ou eixos. Sobreposições são rejeitadas. As medidas são tomadas entre faces internas; o posicionamento exato usa o comprimento livre. Novas junções estendem automaticamente as extremidades livres. Segure Shift para uma parede horizontal ou vertical. As coordenadas do eixo ficam em Propriedades.
tap a wall, then select the opening to change its size and position.|toca una pared y selecciona el hueco para cambiar tamaño y posición.|toque em uma parede e selecione a abertura para alterar tamanho e posição.
tap a location, then edit dimensions, centre and rotation.|toca una ubicación y edita dimensiones, centro y rotación.|toque em um local e edite dimensões, centro e rotação.
pinch with two fingers; use Pan or hold Space and drag (or Shift + drag in Select). Scroll on desktop to zoom.|pellizca con dos dedos; usa Desplazar o mantén Espacio y arrastra (o Mayús + arrastra en Seleccionar). Usa la rueda para el zoom.|use pinça com dois dedos; use Deslocar ou segure Espaço e arraste (ou Shift + arraste em Selecionar). Use a rolagem para zoom.
use metric or imperial. The model is always stored in millimetres; imperial fields accept decimal feet.|usa el sistema métrico o imperial. El modelo se guarda en milímetros; los campos imperiales aceptan pies decimales.|use o sistema métrico ou imperial. O modelo é salvo em milímetros; campos imperiais aceitam pés decimais.
select a room floor, wall face or object, then open Properties to edit. Open Add objects to add furniture, appliances and fixtures near your current view. Precision provides clearance guides, room focus, multi-select, object locks and nudges. Ctrl/Cmd-click to select multiple furnishings. The camera locates and highlights the new object; tap its selected name to locate it again. Drag only a previously selected movable item. Automatic cutaway hides foreground walls; use the wall icon to show all walls.|selecciona el suelo, una cara de pared u objeto y abre Propiedades. Usa Añadir objetos para colocar muebles, electrodomésticos y accesorios cerca de la vista. Precisión ofrece distancias, aislamiento de habitación, selección múltiple, bloqueo y ajustes finos. Usa Ctrl/Cmd + clic para seleccionar varios muebles. La cámara localiza y destaca el nuevo objeto; toca su nombre para localizarlo de nuevo. Arrastra solo objetos móviles previamente seleccionados. El recorte automático oculta las paredes delanteras; usa el icono de pared para mostrarlas todas.|selecione o piso, uma face de parede ou objeto e abra Propriedades. Use Adicionar objetos para inserir móveis, eletrodomésticos e acessórios perto da vista atual. Precisão oferece distâncias, isolamento de cômodo, seleção múltipla, bloqueio e ajustes finos. Use Ctrl/Cmd + clique para selecionar vários móveis. A câmera localiza e destaca o novo objeto; toque no nome para localizá-lo novamente. Arraste apenas objetos móveis previamente selecionados. O corte automático oculta as paredes frontais; use o ícone de parede para mostrar todas.
changes are stored in this browser. Export JSON to create a portable backup.|los cambios se guardan en este navegador. Exporta JSON para una copia portátil.|as alterações são salvas neste navegador. Exporte JSON para criar uma cópia portátil.
Planning aid only. Verify site measurements and structural decisions with qualified professionals.|Solo herramienta de planificación. Comprueba las medidas reales y las decisiones estructurales con profesionales cualificados.|Apenas ferramenta de planejamento. Verifique as medidas reais e decisões estruturais com profissionais qualificados.
Got it|Entendido|Entendi
`;
const feedback = `
Tap endpoint • Shift locks horizontal / vertical|Toca el extremo • Mayús fija horizontal / vertical|Toque no ponto final • Shift fixa horizontal / vertical
Drag a wall or tap its start|Arrastra una pared o toca su inicio|Arraste uma parede ou toque no início
Tap first measurement point|Toca el primer punto de medición|Toque no primeiro ponto de medição
Tap second point|Toca el segundo punto|Toque no segundo ponto
Tap a wall to place door|Toca una pared para colocar una puerta|Toque na parede para colocar uma porta
Tap a wall to place window|Toca una pared para colocar una ventana|Toque na parede para colocar uma janela
Tap to place a column|Toca para colocar un pilar|Toque para inserir um pilar
Tap to place a room label|Toca para colocar una etiqueta de habitación|Toque para inserir um rótulo de cômodo
Choose Wall to begin your floor plan|Elige Pared para empezar tu plano|Escolha Parede para começar sua planta
Moving element|Moviendo elemento|Movendo elemento
Place door|Colocar puerta|Inserir porta
Place window|Colocar ventana|Inserir janela
Place column|Colocar pilar|Inserir pilar
Clear length excludes wall junctions. New corner connections add the required length automatically. Both ends connected — length and angle locked.|La longitud libre excluye las uniones. Las nuevas esquinas añaden automáticamente la longitud necesaria. Ambos extremos conectados: longitud y ángulo bloqueados.|O comprimento livre exclui as junções. Novos cantos adicionam automaticamente o comprimento necessário. Ambas as extremidades conectadas: comprimento e ângulo bloqueados.
Clear length excludes wall junctions. New corner connections add the required length automatically. Resizing preserves connected ends.|La longitud libre excluye las uniones. Las nuevas esquinas añaden automáticamente la longitud necesaria. El cambio de tamaño conserva los extremos conectados.|O comprimento livre exclui as junções. Novos cantos adicionam automaticamente o comprimento necessário. O redimensionamento preserva as extremidades conectadas.
Added outside the clear length. Editing a single connected junction changes the adjoining wall thickness; shared junctions are calculated automatically.|Se añade fuera de la longitud libre. Editar una unión única cambia el grosor de la pared contigua; las uniones compartidas se calculan automáticamente.|Adicionado fora do comprimento livre. Editar uma junção única altera a espessura da parede adjacente; junções compartilhadas são calculadas automaticamente.
Room spans end at the inside face of each partition.|Las medidas terminan en la cara interior de cada tabique.|As medidas terminam na face interna de cada divisória.
Enter a start coordinate, clear length (excluding joined wall thickness), and angle.|Introduce una coordenada inicial, longitud libre (sin grosor de uniones) y ángulo.|Informe a coordenada inicial, comprimento livre (sem espessura das junções) e ângulo.
Tap a wall. Edit the new opening’s position, width, height and sill height.|Toca una pared. Edita posición, ancho, altura y alféizar del hueco.|Toque em uma parede. Edite posição, largura, altura e peitoril da abertura.
Tap a wall. Edit the new opening’s position, width, height and swing.|Toca una pared. Edita posición, ancho, altura y apertura.|Toque em uma parede. Edite posição, largura, altura e sentido de abertura.
Tap the plan to place a column. Set its exact position and rotation after placement.|Toca el plano para colocar un pilar. Ajusta posición y rotación después de colocarlo.|Toque na planta para inserir um pilar. Ajuste posição e rotação após inserir.
Tap directly on a wall to add an opening.|Toca directamente una pared para añadir un hueco.|Toque diretamente em uma parede para adicionar uma abertura.
Opening added. Tap Properties to set exact size.|Hueco añadido. Toca Propiedades para ajustar el tamaño exacto.|Abertura adicionada. Toque em Propriedades para definir o tamanho exato.
Opening must fit without overlapping another opening or a wall junction.|El hueco debe caber sin solaparse con otro hueco o unión.|A abertura deve caber sem sobrepor outra abertura ou junção.
Opening cannot resize or move beyond its available space.|El hueco no puede superar su espacio disponible.|A abertura não pode ser redimensionada ou movida além do espaço disponível.
Opening must fit within its wall.|El hueco debe caber dentro de la pared.|A abertura deve caber dentro da parede.
Opening must fit within the wall without overlapping another opening.|El hueco debe caber en la pared sin solaparse con otro hueco.|A abertura deve caber na parede sem sobrepor outra abertura.
Wall cannot resize without breaking a connection or overlapping geometry.|No se puede redimensionar la pared sin romper una unión o solapar geometría.|Não é possível redimensionar a parede sem romper uma junção ou sobrepor geometria.
Column cannot resize without breaking a connection or overlapping geometry.|No se puede redimensionar el pilar sin romper una unión o solapar geometría.|Não é possível redimensionar o pilar sem romper uma junção ou sobrepor geometria.
Junction size would create invalid wall geometry.|El tamaño de la unión crearía una geometría de pared inválida.|O tamanho da junção criaria geometria de parede inválida.
Walls cannot overlap or cross through one another. End the wall at a junction.|Las paredes no pueden solaparse ni cruzarse. Termina la pared en una unión.|As paredes não podem se sobrepor nem se cruzar. Termine a parede em uma junção.
Wall cannot connect without overlapping existing geometry.|La pared no puede conectarse sin solaparse con la geometría existente.|A parede não pode se conectar sem sobrepor a geometria existente.
Wall must be at least 50 mm long.|La pared debe medir al menos 50 mm.|A parede deve ter pelo menos 50 mm.
Wall must have a positive length.|La pared debe tener longitud positiva.|A parede deve ter comprimento positivo.
That move would create invalid wall or opening geometry.|Ese movimiento crearía una geometría no válida.|Esse movimento criaria uma geometria inválida.
Dimension must be positive.|La dimensión debe ser positiva.|A dimensão deve ser positiva.
Enter a valid number.|Introduce un número válido.|Informe um número válido.
Enter valid numbers for all dimensions.|Introduce números válidos para todas las dimensiones.|Informe números válidos para todas as dimensões.
Unable to edit|No se pudo editar|Não foi possível editar
Use a valid position or elevation for this mounting type.|Usa una posición o elevación válida para este montaje.|Use uma posição ou elevação válida para este tipo de montagem.
Design proposal only. Wall removal is not a structural safety assessment.|Solo propuesta de diseño. Eliminar paredes no equivale a una evaluación estructural.|Apenas proposta de design. Remover paredes não equivale a uma avaliação estrutural.
Dimensions refer to the model, not the screen.|Las dimensiones se refieren al modelo, no a la pantalla.|As dimensões referem-se ao modelo, não à tela.
No free space for a cutout on this wall.|No hay espacio libre para un hueco en esta pared.|Não há espaço livre para uma abertura nesta parede.
Drag the selected opening vertically in 3D or use its elevation slider.|Arrastra el hueco seleccionado verticalmente en 3D o usa su control de elevación.|Arraste a abertura selecionada verticalmente em 3D ou use o controle de elevação.
Pattern repeat must be between 50 and 10,000 mm.|La repetición del patrón debe estar entre 50 y 10.000 mm.|A repetição do padrão deve estar entre 50 e 10.000 mm.
Unlock selected objects before deleting.|Desbloquea los objetos seleccionados antes de eliminarlos.|Desbloqueie os objetos selecionados antes de excluí-los.
Unlock selected objects before moving.|Desbloquea los objetos seleccionados antes de moverlos.|Desbloqueie os objetos selecionados antes de movê-los.
Unlock objects before changing their position.|Desbloquea los objetos antes de cambiar su posición.|Desbloqueie os objetos antes de alterar sua posição.
Unlock or select an individual object to edit it.|Desbloquea o selecciona un objeto individual para editarlo.|Desbloqueie ou selecione um objeto individual para editá-lo.
Unlock from Precision to edit this object.|Desbloquea desde Precisión para editar este objeto.|Desbloqueie em Precisão para editar este objeto.
Move the selection together or use Precision for alignment, rotation and grouping.|Mueve la selección en conjunto o usa Precisión para alinear, girar y agrupar.|Mova a seleção em conjunto ou use Precisão para alinhar, girar e agrupar.
Tap objects to select multiple · drag selected objects to move|Toca varios objetos para seleccionarlos · arrástralos para moverlos|Toque em vários objetos para selecioná-los · arraste para movê-los
Editing object · release to save|Editando objeto · suelta para guardar|Editando objeto · solte para salvar
Moving furniture · release to save|Moviendo mueble · suelta para guardar|Movendo móvel · solte para salvar
Blank plan created|Plano vacío creado|Planta vazia criada
Furnished 100 m² example loaded|Ejemplo amueblado de 100 m² cargado|Exemplo mobiliado de 100 m² carregado
Plan imported|Plano importado|Planta importada
Plan opened|Plano abierto|Planta aberta
Unable to open the saved plan.|No se pudo abrir el plano guardado.|Não foi possível abrir a planta salva.
Unable to import this file.|No se pudo importar este archivo.|Não foi possível importar este arquivo.
Editable plan exported|Plano editable exportado|Planta editável exportada
Vector floor plan exported|Plano vectorial exportado|Planta vetorial exportada
Unsupported or invalid floor plan file.|Archivo de plano no válido o no compatible.|Arquivo de planta inválido ou incompatível.
Invalid project defaults.|Valores predeterminados del proyecto no válidos.|Padrões do projeto inválidos.
Duplicate or missing element ID|Identificador de elemento duplicado o ausente|Identificador do elemento duplicado ou ausente
Invalid wall geometry|Geometría de pared no válida|Geometria de parede inválida
Invalid or overlapping opening|Hueco no válido o solapado|Abertura inválida ou sobreposta
Invalid column|Pilar no válido|Pilar inválido
Invalid column finish|Acabado de pilar no válido|Acabamento de pilar inválido
Invalid label|Etiqueta no válida|Rótulo inválido
Invalid dimension|Dimensión no válida|Dimensão inválida
Invalid wall finish|Acabado de pared no válido|Acabamento de parede inválido
Invalid floor finish|Acabado de suelo no válido|Acabamento de piso inválido
Invalid furniture|Mueble no válido|Móvel inválido
`;
const products = `
Single bed|Cama individual|Cama de solteiro
Double bed|Cama doble|Cama de casal
King bed|Cama king size|Cama king size
Bunk bed|Litera|Beliche
Two-door wardrobe|Armario de dos puertas|Guarda-roupa de duas portas
Bedside table|Mesita de noche|Mesa de cabeceira
Chest of drawers|Cómoda|Cômoda
Bedroom bench|Banco de dormitorio|Banco de quarto
Dressing table|Tocador|Penteadeira
Base cabinet|Mueble bajo de cocina|Armário inferior de cozinha
Wall cabinet|Armario alto de cocina|Armário aéreo
Kitchen island|Isla de cocina|Ilha de cozinha
Countertop|Encimera|Bancada
Sink cabinet|Mueble de fregadero|Gabinete de pia
Refrigerator|Frigorífico|Geladeira
Built-in oven|Horno empotrado|Forno de embutir
Freestanding cooker|Cocina independiente|Fogão de piso
Induction cooktop|Placa de inducción|Cooktop por indução
Microwave|Microondas|Micro-ondas
Dishwasher|Lavavajillas|Lava-louças
Extractor hood|Campana extractora|Coifa
Three-seat sofa|Sofá de tres plazas|Sofá de três lugares
Two-seat sofa|Sofá de dos plazas|Sofá de dois lugares
Corner sectional|Sofá esquinero|Sofá de canto
Armchair|Sillón|Poltrona
Coffee table|Mesa de centro|Mesa de centro
TV console|Mueble de TV|Rack de TV
Television|Televisor|Televisão
Cube shelving|Estantería de cubos|Estante de nichos
Tall bookcase|Librería alta|Estante alta de livros
Rectangular dining table|Mesa de comedor rectangular|Mesa de jantar retangular
Round dining table|Mesa de comedor redonda|Mesa de jantar redonda
Dining chair|Silla de comedor|Cadeira de jantar
Sideboard|Aparador|Buffet
Bar stool|Taburete de bar|Banqueta
Writing desk|Escritorio|Mesa de escritório
Standing desk|Escritorio de pie|Mesa de trabalho em pé
Office chair|Silla de oficina|Cadeira de escritório
Computer monitor|Monitor|Monitor de computador
Filing cabinet|Archivador|Arquivo de escritório
Toilet|Inodoro|Vaso sanitário
Bathtub|Bañera|Banheira
Shower enclosure|Mampara de ducha|Box de chuveiro
Vanity with basin|Mueble de baño con lavabo|Gabinete com cuba
Wall mirror|Espejo de pared|Espelho de parede
Washing machine|Lavadora|Máquina de lavar
Tumble dryer|Secadora|Secadora de roupas
Laundry basket|Cesto de ropa|Cesto de roupas
Utility shelving|Estantería auxiliar|Estante utilitária
Floor lamp|Lámpara de pie|Luminária de piso
Table lamp|Lámpara de mesa|Abajur
Pendant light|Lámpara colgante|Luminária pendente
Area rug|Alfombra|Tapete
Potted plant|Planta en maceta|Planta em vaso
Framed artwork|Cuadro enmarcado|Quadro decorativo
Curtain panel|Cortina|Cortina
Decorative vase|Jarrón decorativo|Vaso decorativo
Queen bed|Cama queen size|Cama queen size
Small double bed|Cama doble pequeña|Cama de casal compacta
Three-door wardrobe|Armario de tres puertas|Guarda-roupa de três portas
Four-seat dining table|Mesa de comedor de cuatro plazas|Mesa de jantar de quatro lugares
Compact desk|Escritorio compacto|Mesa de escritório compacta
Single kitchen sink|Fregadero de una cubeta|Pia de cozinha de uma cuba
Double kitchen sink|Fregadero de dos cubetas|Pia de cozinha de duas cubas
Undermount kitchen sink|Fregadero bajo encimera|Cuba de embutir de cozinha
Kitchen gooseneck faucet|Grifo de cocina de cuello alto|Torneira de cozinha bica alta
Basin mixer faucet|Grifo monomando de lavabo|Misturador para lavatório
Wall-mounted faucet|Grifo de pared|Torneira de parede
Countertop washbasin|Lavabo sobre encimera|Cuba de apoio
Wall-mounted washbasin|Lavabo suspendido|Lavatório suspenso
Pedestal washbasin|Lavabo con pedestal|Lavatório com coluna
Wall-hung toilet|Inodoro suspendido|Vaso sanitário suspenso
Floor-standing bidet|Bidé de suelo|Bidê de piso
Freestanding bathtub|Bañera exenta|Banheira independente
Compact built-in bathtub|Bañera empotrada compacta|Banheira de embutir compacta
Walk-in shower|Ducha abierta|Box de chuveiro aberto
Corner shower enclosure|Mampara de ducha esquinera|Box de chuveiro de canto
Shower tray|Plato de ducha|Base de chuveiro
Rain shower and mixer|Ducha de lluvia con mezclador|Chuveiro de teto com misturador
Double vanity with basins|Mueble de baño con doble lavabo|Gabinete com duas cubas
Floating vanity with basin|Mueble de baño suspendido con lavabo|Gabinete suspenso com cuba
Utility sink|Pila de lavadero|Tanque de lavanderia
Laundry base cabinet|Mueble bajo de lavadero|Armário inferior de lavanderia
Single-door wardrobe|Armario de una puerta|Guarda-roupa de uma porta
Three-seat sofa bed|Sofá cama de tres plazas|Sofá-cama de três lugares
Tall pantry cabinet|Armario alto de despensa|Armário alto de despensa
Kitchen cart|Carrito de cocina|Carrinho de cozinha
Wine cooler|Vinoteca|Adega climatizada
Dining bench|Banco de comedor|Banco de jantar
Shoe storage cabinet|Zapatero|Sapateira
Laptop computer|Ordenador portátil|Notebook
Wall-mounted towel rack|Toallero de pared|Toalheiro de parede
Panel radiator|Radiador de panel|Radiador de painel
Flush ceiling light|Plafón|Plafon de teto
Fixed shower screen|Mampara de ducha fija|Divisória fixa de chuveiro
`;
const version2 = `
View|Vista|Vista
View options|Opciones de vista|Opções de visualização
Close view options|Cerrar opciones de vista|Fechar opções de visualização
Walkthrough|Recorrido virtual|Passeio virtual
Immersive view|Vista inmersiva|Vista imersiva
Exit walkthrough|Salir del recorrido|Sair do passeio
← Exit walkthrough|← Salir del recorrido|← Sair do passeio
← Exit immersive view|← Salir de vista inmersiva|← Sair da vista imersiva
Daylight|Luz de día|Luz do dia
Evening|Atardecer|Anoitecer
Go to room|Ir a habitación|Ir para cômodo
Drag to look around · WASD / arrow keys to walk|Arrastra para mirar · WASD / flechas para caminar|Arraste para olhar · WASD / setas para caminhar
Walk controls|Controles del recorrido|Controles do passeio
Walk forward|Caminar hacia delante|Andar para frente
Walk backward|Caminar hacia atrás|Andar para trás
Walk left|Caminar a la izquierda|Andar para a esquerda
Walk right|Caminar a la derecha|Andar para a direita
Draw a room with clear walking space first.|Dibuja primero una habitación con espacio libre para caminar.|Desenhe primeiro um cômodo com espaço livre para andar.
No clear walking space in this room.|No hay espacio libre para caminar en esta habitación.|Não há espaço livre para andar neste cômodo.
Modular furniture|Muebles modulares|Móveis modulares
Extend module|Ampliar módulo|Estender módulo
Extend|Ampliar|Estender
Extend left|Ampliar a la izquierda|Estender à esquerda
Extend right|Ampliar a la derecha|Estender à direita
Create continuous countertop|Crear encimera continua|Criar bancada contínua
Select a connected, level cabinet run with clear space above.|Selecciona muebles bajos unidos, nivelados y con espacio libre encima.|Selecione armários inferiores unidos, nivelados e com espaço livre acima.
No clear space to extend this module.|No hay espacio libre para ampliar este módulo.|Não há espaço livre para estender este módulo.
Base cabinet 40 cm|Mueble bajo de 40 cm|Armário inferior de 40 cm
Base cabinet 80 cm|Mueble bajo de 80 cm|Armário inferior de 80 cm
Wall cabinet 40 cm|Armario alto de 40 cm|Armário aéreo de 40 cm
Wall cabinet 80 cm|Armario alto de 80 cm|Armário aéreo de 80 cm
Design variations|Variantes de diseño|Variações de design
Explore alternatives without changing the original|Explora alternativas sin cambiar el original|Explore alternativas sem alterar o original
Each variation is a separate saved plan. Changes never modify the original.|Cada variante es un plano independiente. Los cambios nunca modifican el original.|Cada variação é uma planta independente. As alterações nunca modificam o original.
Current design|Diseño actual|Design atual
Original design|Diseño original|Design original
Design variation|Variante de diseño|Variação de design
New variation name|Nombre de nueva variante|Nome da nova variação
E.g. Warm kitchen|P. ej. Cocina cálida|Ex.: Cozinha aconchegante
Create variation|Crear variante|Criar variação
Design variation created|Variante de diseño creada|Variação de design criada
Enter a unique variation name.|Introduce un nombre único para la variante.|Informe um nome exclusivo para a variação.
Invalid variation reference.|Referencia de variante no válida.|Referência de variação inválida.
`;
const photoStudio = `
Photo Studio|Estudio fotográfico|Estúdio fotográfico
Generate realistic images of your design|Genera imágenes realistas de tu diseño|Gere imagens realistas do seu projeto
‹ Back to planner|‹ Volver al planificador|‹ Voltar ao planejador
Experimental|Experimental|Experimental
Photographic preview|Vista previa fotográfica|Prévia fotográfica
Rendered image|Imagen renderizada|Imagem renderizada
Preparing studio…|Preparando el estudio…|Preparando o estúdio…
Photo settings|Ajustes de fotografía|Configurações da foto
Composition|Composición|Composição
Whole home|Toda la vivienda|Toda a casa
Current 3D camera|Cámara 3D actual|Câmera 3D atual
Camera position|Posición de cámara|Posição da câmera
Corner 1|Esquina 1|Canto 1
Corner 2|Esquina 2|Canto 2
Corner 3|Esquina 3|Canto 3
Corner 4|Esquina 4|Canto 4
Look direction|Dirección de la mirada|Direção do olhar
Camera tilt|Inclinación de cámara|Inclinação da câmera
Night|Noche|Noite
Aspect ratio|Relación de aspecto|Proporção
Landscape · 16:9|Horizontal · 16:9|Paisagem · 16:9
Square · 1:1|Cuadrado · 1:1|Quadrado · 1:1
Portrait · 4:5|Vertical · 4:5|Retrato · 4:5
Resolution|Resolución|Resolução
Exposure|Exposición|Exposição
Generate photo|Generar foto|Gerar foto
Cancel render|Cancelar renderizado|Cancelar renderização
Save PNG|Guardar PNG|Salvar PNG
Compose again|Volver a encuadrar|Enquadrar novamente
Your plan is read-only. Photos are generated locally using your actual floor plan and furniture. Drag the overview to frame your image.|Tu plano es de solo lectura. Las fotos se generan localmente con tu plano y muebles reales. Arrastra la vista general para encuadrar la imagen.|Sua planta é somente leitura. As fotos são geradas localmente com a planta e os móveis do seu projeto. Arraste a vista geral para enquadrar a imagem.
Photo studio is unavailable on this device. Your plan is safe.|El estudio fotográfico no está disponible en este dispositivo. Tu plano está a salvo.|O estúdio fotográfico não está disponível neste dispositivo. Sua planta está segura.
No clear camera position in this room.|No hay una posición libre para la cámara en esta habitación.|Não há uma posição livre para a câmera neste cômodo.
Rendering photo…|Renderizando foto…|Renderizando foto…
Render cancelled|Renderizado cancelado|Renderização cancelada
Assets changed during rendering. Generate the photo again.|Los recursos cambiaron durante el renderizado. Genera la foto de nuevo.|Os recursos mudaram durante a renderização. Gere a foto novamente.
Photo ready|Foto lista|Foto pronta
Photo composition preview|Vista previa de composición|Prévia da composição da foto
Device-limited quality|Calidad limitada por dispositivo|Qualidade limitada pelo dispositivo
samples|muestras|amostras
Loading local materials and furniture…|Cargando materiales y muebles locales…|Carregando materiais e móveis locais…
Quality|Calidad|Qualidade
Draft|Borrador|Rascunho
Balanced|Equilibrada|Equilibrada
Fine|Alta|Alta
Render photo|Renderizar foto|Renderizar foto
Preparing ray-traced scene…|Preparando escena con trazado de rayos…|Preparando cena com traçado de raios…
Tracing light paths…|Simulando trayectorias de luz…|Simulando trajetórias de luz…
Path tracing is not supported on this device.|El dispositivo no admite el trazado de rayos.|Este dispositivo não oferece suporte a traçado de raios.
Scene exceeds the safe rendering budget. Select an individual room.|La escena supera el límite seguro. Selecciona una habitación.|A cena excede o limite seguro. Selecione um cômodo.
Path tracing failed to start. Try a smaller room or resolution.|No se pudo iniciar el trazado. Prueba con una habitación o resolución menor.|Não foi possível iniciar o traçado. Tente um cômodo ou resolução menor.
The path tracer returned an empty image.|El trazador devolvió una imagen vacía.|O renderizador retornou uma imagem vazia.
Photo rendering failed|Error de renderizado|Falha de renderização
Composition preview — render to trace light|Vista previa de composición — renderiza para simular la luz|Prévia de composição — renderize para simular a luz
Room shots on smaller devices limit geometry outside the room.|En dispositivos pequeños, las vistas de habitaciones limitan la geometría exterior.|Em dispositivos menores, as imagens de cômodos limitam a geometria externa.
Ready to generate|Listo para generar|Pronto para gerar
Unable to open Photo Studio safely. Export your project first.|No se puede abrir el estudio de forma segura. Exporta el proyecto primero.|Não foi possível abrir o estúdio com segurança. Exporte o projeto primeiro.
`;
export const translations = Object.fromEntries(
  [messages, feedback, products, version2, photoStudio]
    .join('\n')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [key, es, pt] = line.split('|');
      return [key, { es, 'pt-BR': pt }];
    }),
);
