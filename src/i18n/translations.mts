// Canonical English message -> Spanish (Spain) -> Portuguese (Brazil).
// Keep domain identifiers, dimensions, and stored project names independent of language.
const messages = `
Language|Idioma|Idioma
More tools|Más herramientas|Mais ferramentas
Walk|Recorrer|Passear
Cutaway|Corte|Corte
Settings|Ajustes|Ajustes
Start your floor plan|Empieza tu plano|Comece sua planta
You can change everything later.|Podrás cambiarlo todo después.|Você poderá mudar tudo depois.
Draw a room|Dibujar una habitación|Desenhar um cômodo
Add a rectangle|Añadir un rectángulo|Adicionar um retângulo
Use the example|Usar el ejemplo|Usar o exemplo
Add a rectangular room|Añadir habitación rectangular|Adicionar cômodo retangular
Measure between the inner faces of the walls.|Mide entre las caras interiores de las paredes.|Meça entre as faces internas das paredes.
Add room|Añadir habitación|Adicionar cômodo
Lock object|Bloquear objeto|Bloquear objeto
Delete object|Eliminar objeto|Excluir objeto
Change finishes in 3D|Cambiar acabados en 3D|Mudar acabamentos em 3D
Ungroup in 3D to change one object.|Desagrupa en 3D para cambiar un solo objeto.|Desagrupe em 3D para mudar um só objeto.
Page Down and Page Up select each element. Arrow keys move the selected one. Enter opens its properties.|Av Pág y Re Pág seleccionan cada elemento. Las flechas mueven el seleccionado. Intro abre sus propiedades.|Page Down e Page Up selecionam cada elemento. As setas movem o selecionado. Enter abre as propriedades.
Draw|Dibujar|Desenhar
Choose Wall, then tap two points or drag. Ends join by themselves.|Elige Pared y toca dos puntos, o arrastra. Los extremos se unen solos.|Escolha Parede e toque em dois pontos, ou arraste. As pontas se unem sozinhas.
Tap a wall with Door or Window to add an opening.|Toca una pared con Puerta o Ventana para añadir un hueco.|Toque em uma parede com Porta ou Janela para adicionar uma abertura.
Measurements run between the inner faces of the walls.|Las medidas van entre las caras interiores de las paredes.|As medidas vão entre as faces internas das paredes.
Change something|Cambiar algo|Mudar algo
Tap it once to select it, then drag to move it.|Tócalo una vez para seleccionarlo y arrástralo para moverlo.|Toque uma vez para selecionar e arraste para mover.
The panel shows its exact size and position.|El panel muestra su tamaño y posición exactos.|O painel mostra o tamanho e a posição exatos.
Undo is always at the top of the screen.|Deshacer está siempre en la parte superior.|Desfazer está sempre no topo da tela.
Furnish|Amueblar|Mobiliar
Open 3D and choose Objects to add furniture.|Abre 3D y elige Objetos para añadir muebles.|Abra o 3D e escolha Objetos para adicionar móveis.
Tap a floor, a wall or an object to change its material and color.|Toca un suelo, una pared o un objeto para cambiar su material y color.|Toque em um piso, parede ou objeto para mudar o material e a cor.
Move and turn furniture in 2D or in 3D.|Mueve y gira los muebles en 2D o en 3D.|Mova e gire os móveis em 2D ou em 3D.
Look around|Explorar|Explorar
Pinch or scroll to zoom. Use Pan to move the plan.|Pellizca o usa la rueda para ampliar. Usa Desplazar para mover el plano.|Faça pinça ou role para ampliar. Use Deslocar para mover a planta.
Choose Walk in 3D to walk through your home.|Elige Recorrer en 3D para caminar por tu vivienda.|Escolha Passear em 3D para andar pela sua casa.
Keep your work|Conservar tu trabajo|Guardar seu trabalho
Plans are saved in this browser as you work.|Los planos se guardan en este navegador mientras trabajas.|As plantas são salvas neste navegador enquanto você trabalha.
Export a JSON file to keep a backup or move to another device.|Exporta un archivo JSON como copia o para cambiar de dispositivo.|Exporte um arquivo JSON como cópia ou para mudar de dispositivo.
Keyboard shortcuts|Atajos de teclado|Atalhos de teclado
Switch between the plan and 3D|Cambiar entre el plano y 3D|Alternar entre a planta e o 3D
Select, wall, door, window|Seleccionar, pared, puerta, ventana|Selecionar, parede, porta, janela
Column, label, measure, pan|Columna, etiqueta, medir, desplazar|Coluna, rótulo, medir, deslocar
Select the previous or next element|Seleccionar el elemento anterior o siguiente|Selecionar o elemento anterior ou seguinte
Move the selected element|Mover el elemento seleccionado|Mover o elemento selecionado
Straight walls; move without magnets|Paredes rectas; mover sin imanes|Paredes retas; mover sem ímãs
Hold and drag to pan|Mantener y arrastrar para desplazar|Segurar e arrastar para deslocar
Fit the plan to the screen|Ajustar el plano a la pantalla|Ajustar a planta à tela
Delete the selected element|Eliminar el elemento seleccionado|Excluir o elemento selecionado
Walk in the walkthrough|Caminar en el recorrido|Andar no passeio
Back to quick properties|Volver a propiedades rápidas|Voltar às propriedades rápidas
Rooms|Cuartos|Cômodos
Size|Tamaño|Tamanho
Details|Detalles|Detalhes
Place object|Colocar objeto|Posicionar objeto
Edit exact measurement|Editar medida exacta|Editar medida exata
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
Select|Elegir|Escolher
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
Reduce transparency|Reducir transparencia|Reduzir transparência
Object actions|Acciones del objeto|Ações do objeto
Close object actions|Cerrar acciones del objeto|Fechar ações do objeto
Advanced properties|Propiedades avanzadas|Propriedades avançadas
Advanced|Avanzado|Avançado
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
Resize|Tamaño|Tamanho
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
Materials|Materiales|Materiais
Objects|Objetos|Objetos
Transform|Transformar|Transformar
Style|Estilo|Estilo
Interior editing tools|Herramientas de edición de interiores|Ferramentas de edição de interiores
More interior tools|Más herramientas de interiores|Mais ferramentas de interiores
Materials and properties|Materiales y propiedades|Materiais e propriedades
Object properties sections|Secciones de propiedades del objeto|Seções de propriedades do objeto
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
Grid spacing|Cuadrícula|Grade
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
Drag to look · Tap to walk · WASD / arrow keys|Arrastra para mirar · Toca para caminar · WASD / flechas|Arraste para olhar · Toque para andar · WASD / setas
Time of day|Hora del día|Hora do dia
North on the plan|Norte en el plano|Norte na planta
Hemisphere|Hemisferio|Hemisfério
Northern|Norte|Norte
Southern|Sur|Sul
Save image|Guardar imagen|Salvar imagem
Image saved|Imagen guardada|Imagem salva
The image could not be saved.|No se pudo guardar la imagen.|Não foi possível salvar a imagem.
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
const precisionStudio = `
Reference grid|Cuadrícula de referencia|Grade de referência
Graphics quality|Calidad gráfica|Qualidade gráfica
Automatic|Automática|Automática
Performance|Rendimiento|Desempenho
Balanced|Equilibrada|Equilibrada
Ultra|Ultra|Ultra
`;
const licences = `
Licences and credits|Licencias y créditos|Licenças e créditos
App|Aplicación|Aplicativo
Home Planner is open source under the MIT licence.|Home Planner es código abierto con licencia MIT.|O Home Planner é código aberto sob a licença MIT.
MIT licence|Licencia MIT|Licença MIT
3D models|Modelos 3D|Modelos 3D
Models belong to their authors, who shared them under open licences.|Los modelos pertenecen a sus autores, que los compartieron con licencias abiertas.|Os modelos pertencem aos seus autores, que os compartilharam sob licenças abertas.
Textures and lighting|Texturas e iluminación|Texturas e iluminação
Software|Software|Software
Simplified and textures resized|Simplificado y con texturas reducidas|Simplificado e com texturas reduzidas
Home Planner is not affiliated with or endorsed by IKEA, any other furniture brand, or the authors listed here.|Home Planner no está afiliado a IKEA, a ninguna otra marca de muebles ni a los autores aquí citados, ni cuenta con su respaldo.|O Home Planner não é afiliado à IKEA, a nenhuma outra marca de móveis nem aos autores aqui citados, nem conta com o seu endosso.
`;
const openModels = `
Tall cube shelf with boxes|Estantería alta de cubos con cajas|Estante alta de nichos com caixas
Steel-frame shelving, wide|Estantería de acero ancha|Estante de aço larga
Steel-frame shelving, narrow|Estantería de acero estrecha|Estante de aço estreita
Steel-frame room divider|Estantería separadora de acero|Estante divisória de aço
Open shelf with drawers|Estantería abierta con cajones|Estante aberta com gavetas
Painted tall bookcase|Librería alta pintada|Estante alta pintada
Panelled two-door wardrobe|Armario de dos puertas con paneles|Guarda-roupa de duas portas almofadadas
Fridge with top freezer|Frigorífico con congelador superior|Geladeira com freezer superior
Front-loading washing machine|Lavadora de carga frontal|Máquina de lavar com abertura frontal
Close-coupled toilet|Inodoro con cisterna|Vaso sanitário com caixa acoplada
Pedestal washbasin with tap|Lavabo de pedestal con grifo|Pia com coluna e torneira
Kitchen sink with drainer and tap|Fregadero con escurridor y grifo|Pia de cozinha com escorredor e torneira
Clawfoot bathtub|Bañera con patas|Banheira vitoriana com pés
Oval freestanding bathtub|Bañera exenta ovalada|Banheira oval independente
Monitor on stand|Monitor con soporte|Monitor com suporte
Metal desk with drawers|Escritorio metálico con cajones|Escrivaninha de metal com gavetas
High-back office chair|Silla de oficina de respaldo alto|Cadeira de escritório de encosto alto
Adjustable arm desk lamp|Flexo de brazo articulado|Luminária de mesa articulada
Drum-shade floor lamp|Lámpara de pie con pantalla cilíndrica|Luminária de piso com cúpula cilíndrica
Heated towel radiator|Radiador toallero|Toalheiro aquecido
Ivy in a terracotta urn|Hiedra en maceta de terracota|Hera em vaso de terracota
Leafy plant in a round pot|Planta frondosa en maceta redonda|Planta folhosa em vaso redondo
Small succulent|Suculenta pequeña|Suculenta pequena
Lucky bamboo|Bambú de la suerte|Bambu-da-sorte
Flatweave rug with diamonds|Alfombra plana con rombos|Tapete liso com losangos
Patterned red rug|Alfombra roja estampada|Tapete vermelho estampado
Arched gilded mirror|Espejo dorado en arco|Espelho dourado em arco
Leather ottoman|Puf de cuero|Pufe de couro
Leather lounge chair|Butaca de cuero|Poltrona de couro
Round coffee table|Mesa de centro redonda|Mesa de centro redonda
Lattice-top coffee table|Mesa de centro con celosía|Mesa de centro com treliça
Industrial side table|Mesa auxiliar industrial|Mesa lateral industrial
Tall pedestal table|Mesa pedestal alta|Mesa pedestal alta
Low console with shelf|Consola baja con balda|Aparador baixo com prateleira
Wooden low-back bar stool|Taburete alto de madera con respaldo bajo|Banqueta alta de madeira com encosto baixo
Padded metal bar stool|Taburete alto metálico acolchado|Banqueta alta de metal estofada
Metal stool with wooden seat|Taburete metálico con asiento de madera|Banco de metal com assento de madeira
Turned-leg wooden stool|Taburete de madera con patas torneadas|Banco de madeira com pés torneados
Painted wooden chair|Silla de madera pintada|Cadeira de madeira pintada
Trestle dining table|Mesa de comedor de caballete|Mesa de jantar com cavaletes
Painted kitchen sideboard|Aparador de cocina pintado|Aparador de cozinha pintado
Stackable garden chair|Silla de jardín apilable|Cadeira de jardim empilhável
Folding bistro set|Conjunto plegable de mesa y sillas|Conjunto bistrô dobrável
Classic two-seat sofa|Sofá clásico de dos plazas|Sofá clássico de dois lugares
Painted wooden sofa|Sofá de madera pintada|Sofá de madeira pintada
Classic carved armchair|Sillón clásico tallado|Poltrona clássica entalhada
Rocking chair|Mecedora|Cadeira de balanço
Carved wooden bed|Cama de madera tallada|Cama de madeira entalhada
Day bed with cushions|Diván con cojines|Sofá-cama divã com almofadas
Painted bedside table|Mesita de noche pintada|Mesa de cabeceira pintada
Hall bench with shelf|Banco de recibidor con balda|Banco de entrada com prateleira
Blender|Batidora de vaso|Liquidificador
Toaster|Tostadora|Torradeira
Wicker tray basket|Cesta bandeja de mimbre|Cesto bandeja de vime
Tied-back curtains|Cortinas recogidas|Cortinas com amarração
Industrial pendant light|Lámpara colgante industrial|Pendente industrial
Chandelier|Lámpara de araña|Lustre
Caged wall lamp|Aplique con rejilla|Arandela com grade
Metal table lamp|Lámpara de mesa metálica|Abajur de metal
Ceiling fan|Ventilador de techo|Ventilador de teto
Wall air conditioner|Aire acondicionado de pared|Ar-condicionado de parede
Wall clock|Reloj de pared|Relógio de parede
Framed landscape painting|Cuadro de paisaje enmarcado|Quadro de paisagem emoldurado
Stack of books|Pila de libros|Pilha de livros
Pair of cushions|Par de cojines|Par de almofadas
Inkjet printer|Impresora de inyección de tinta|Impressora a jato de tinta
Stone fireplace|Chimenea de piedra|Lareira de pedra
Grand piano|Piano de cola|Piano de cauda
Wooden easel|Caballete de madera|Cavalete de madeira
Grandfather clock|Reloj de pie|Relógio de pêndulo
Wooden planter box|Jardinera de madera|Floreira de madeira
Wheeled bin|Cubo de basura con ruedas|Lixeira com rodas
Parasol|Sombrilla|Guarda-sol
Kettle barbecue|Barbacoa de carbón|Churrasqueira a carvão
Garden bench|Banco de jardín|Banco de jardim
Open wardrobe 50 cm, hanging rail|Armario abierto 50 cm, barra|Guarda-roupa aberto 50 cm, cabideiro
Open wardrobe 100 cm, rail and drawers|Armario abierto 100 cm, barra y cajones|Guarda-roupa aberto 100 cm, cabideiro e gavetas
Open wardrobe 100 cm, two rails|Armario abierto 100 cm, dos barras|Guarda-roupa aberto 100 cm, dois cabideiros
Open wardrobe 50 cm, shelves|Armario abierto 50 cm, baldas|Guarda-roupa aberto 50 cm, prateleiras
Open wardrobe 50 cm, shelves and drawers|Armario abierto 50 cm, baldas y cajones|Guarda-roupa aberto 50 cm, prateleiras e gavetas
Open wardrobe 75 cm, shoe shelves|Armario abierto 75 cm, zapatero|Guarda-roupa aberto 75 cm, sapateira
Open wardrobe set 175 cm|Conjunto de armario abierto 175 cm|Conjunto de guarda-roupa aberto 175 cm
Open corner wardrobe|Armario abierto de esquina|Guarda-roupa aberto de canto
Wardrobe 50 cm, one door|Armario 50 cm, una puerta|Guarda-roupa 50 cm, uma porta
Wardrobe 100 cm, two doors|Armario 100 cm, dos puertas|Guarda-roupa 100 cm, duas portas
Wardrobe 150 cm, three doors|Armario 150 cm, tres puertas|Guarda-roupa 150 cm, três portas
Wardrobe 200 cm, four doors|Armario 200 cm, cuatro puertas|Guarda-roupa 200 cm, quatro portas
Wardrobe 100 cm, framed doors|Armario 100 cm, puertas con marco|Guarda-roupa 100 cm, portas com moldura
Wardrobe 100 cm, framed doors and drawers|Armario 100 cm, puertas con marco y cajones|Guarda-roupa 100 cm, portas com moldura e gavetas
Wardrobe 50 cm, mirror door|Armario 50 cm, puerta con espejo|Guarda-roupa 50 cm, porta com espelho
Wardrobe 100 cm, mirror doors|Armario 100 cm, puertas con espejo|Guarda-roupa 100 cm, portas com espelho
Wardrobe 100 cm, glass doors|Armario 100 cm, puertas de vidrio|Guarda-roupa 100 cm, portas de vidro
Sliding wardrobe 150 cm|Armario corredero 150 cm|Guarda-roupa de correr 150 cm
Sliding wardrobe 200 cm|Armario corredero 200 cm|Guarda-roupa de correr 200 cm
Sliding wardrobe 200 cm, mirror|Armario corredero 200 cm, espejo|Guarda-roupa de correr 200 cm, espelho
Sliding wardrobe 300 cm, mirror|Armario corredero 300 cm, espejo|Guarda-roupa de correr 300 cm, espelho
Base unit 40 cm, door|Módulo bajo 40 cm, puerta|Módulo inferior 40 cm, porta
Base unit 60 cm, door|Módulo bajo 60 cm, puerta|Módulo inferior 60 cm, porta
Base unit 80 cm, two doors|Módulo bajo 80 cm, dos puertas|Módulo inferior 80 cm, duas portas
Base unit 40 cm, drawers|Módulo bajo 40 cm, cajones|Módulo inferior 40 cm, gavetas
Base unit 60 cm, drawers|Módulo bajo 60 cm, cajones|Módulo inferior 60 cm, gavetas
Base unit 80 cm, drawers|Módulo bajo 80 cm, cajones|Módulo inferior 80 cm, gavetas
Base unit 60 cm, drawer and door|Módulo bajo 60 cm, cajón y puerta|Módulo inferior 60 cm, gaveta e porta
Base unit 30 cm, pull-out|Módulo bajo 30 cm, extraíble|Módulo inferior 30 cm, extraível
Base unit 40 cm, open shelves|Módulo bajo 40 cm, baldas abiertas|Módulo inferior 40 cm, prateleiras abertas
Sink base unit 60 cm|Módulo bajo para fregadero 60 cm|Módulo inferior para pia 60 cm
Sink base unit 80 cm|Módulo bajo para fregadero 80 cm|Módulo inferior para pia 80 cm
Oven base unit 60 cm|Módulo bajo para horno 60 cm|Módulo inferior para forno 60 cm
Integrated dishwasher 60 cm|Lavavajillas integrado 60 cm|Lava-louças integrada 60 cm
Corner base unit|Módulo bajo de esquina|Módulo inferior de canto
Wall unit 40 cm, door|Módulo alto 40 cm, puerta|Módulo superior 40 cm, porta
Wall unit 60 cm, door|Módulo alto 60 cm, puerta|Módulo superior 60 cm, porta
Wall unit 80 cm, two doors|Módulo alto 80 cm, dos puertas|Módulo superior 80 cm, duas portas
Wall unit 40 cm, glass door|Módulo alto 40 cm, puerta de vidrio|Módulo superior 40 cm, porta de vidro
Wall unit 80 cm, glass doors|Módulo alto 80 cm, puertas de vidrio|Módulo superior 80 cm, portas de vidro
Wall unit 40 cm, open shelves|Módulo alto 40 cm, baldas abiertas|Módulo superior 40 cm, prateleiras abertas
Wall unit 80 cm, open shelves|Módulo alto 80 cm, baldas abiertas|Módulo superior 80 cm, prateleiras abertas
Wall unit 80 cm, lift-up door|Módulo alto 80 cm, puerta abatible|Módulo superior 80 cm, porta basculante
Bridge unit 60 cm, above the fridge|Módulo puente 60 cm, sobre el frigorífico|Módulo ponte 60 cm, sobre a geladeira
Wall unit 60 cm, built-in hood|Módulo alto 60 cm, campana integrada|Módulo superior 60 cm, coifa embutida
Corner wall unit|Módulo alto de esquina|Módulo superior de canto
Tall unit 40 cm, pantry|Columna 40 cm, despensero|Torre 40 cm, despensa
Tall unit 60 cm, pantry|Columna 60 cm, despensero|Torre 60 cm, despensa
Tall unit 80 cm, pantry|Columna 80 cm, despensero|Torre 80 cm, despensa
Tall unit 60 cm, oven and microwave|Columna 60 cm, horno y microondas|Torre 60 cm, forno e micro-ondas
Tall unit 60 cm, integrated fridge|Columna 60 cm, frigorífico integrado|Torre 60 cm, geladeira embutida
Wooden worktop 180 cm|Encimera de madera 180 cm|Bancada de madeira 180 cm
Dark stone worktop 180 cm|Encimera de piedra oscura 180 cm|Bancada de pedra escura 180 cm
`;
export const translations = Object.fromEntries(
  [messages, feedback, products, version2, precisionStudio, licences, openModels]
    .join('\n')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [key, es, pt] = line.split('|');
      return [key, { es, 'pt-BR': pt }];
    }),
);
