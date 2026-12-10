import type { BloqueContrato, CampoContrato, PlantillaContratoEntrada } from "./tipos";

// El contrato en papel «CONT. PRESTACIÓN DE SERVICIOS PRESTADORES» (feb. 2025), pasado a
// bloques. Con él se crea el primer contrato y arranca cada «Nuevo contrato». Llega sin habilitar:
// los prestadores no lo ven hasta que alguien lo revise y lo habilite para su año.

const dato = (etiqueta: string, texto: string, ancho: "medio" | "completo" = "medio"): BloqueContrato => ({
  tipo: "dato", etiqueta, texto, ancho, firma: null,
});
const parrafo = (texto: string): BloqueContrato => ({ tipo: "parrafo", texto, etiqueta: null, ancho: "completo", firma: null });

const CAMPOS: CampoContrato[] = [
  { clave: "nombre_completo", etiqueta: "Nombre completo", tipo: "texto", requerido: true, ayuda: null },
  { clave: "cedula", etiqueta: "Número de cédula", tipo: "numero", requerido: true, ayuda: null },
  {
    clave: "nacimiento",
    etiqueta: "Lugar, fecha de nacimiento y nacionalidad",
    tipo: "texto",
    requerido: true,
    ayuda: "Por ejemplo: Medellín, 15 de marzo de 1995, colombiana.",
  },
  { clave: "direccion", etiqueta: "Dirección donde vive", tipo: "texto", requerido: true, ayuda: null },
  { clave: "ciudad", etiqueta: "Ciudad donde vive", tipo: "texto", requerido: true, ayuda: null },
  { clave: "firma", etiqueta: "Firma", tipo: "firma", requerido: true, ayuda: null },
];

const BLOQUES: BloqueContrato[] = [
  {
    tipo: "titulo",
    texto: "CONTRATO DE PRESTACIÓN DE SERVICIOS DE ATENCIÓN DE ASAMBLEAS PARA LA EMPRESA CLASE ALPHA S.A.S. INFERIOR A 3 MESES",
    etiqueta: null,
    ancho: "completo",
    firma: null,
  },
  dato("Nombre del empleador", "DIANA PATRICIA VALENCIA VANEGAS"),
  dato("Dirección del empleador", "TRANSVERSAL 34 A SUR # 32 B - 29"),
  dato("Nombre del trabajador", "{{nombre_completo}}"),
  dato("Dirección del trabajador", "{{direccion}}"),
  dato("Lugar, fecha de nacimiento y nacionalidad", "{{nacimiento}}"),
  dato("Cargo y oficio que desempeñará el trabajador:", "AUXILIAR LOGÍSTICO"),
  dato(
    "Salario",
    "**$82,000 POR UN SERVICIO DE 7 HORAS presencial y $70,000 por un servicio de 6 horas virtual (valor de hora extra $11,200)**",
    "completo"
  ),
  dato("Periodos de pago", "QUINCENAL"),
  dato("Fecha de iniciación de labores", "01 DE FEBRERO DEL 2025"),
  dato("Lugar donde desempeñará labores", "SEGÚN EL ASIGNADO"),
  dato("Lugar de contratación.", "ENVIGADO, ANTIOQUIA"),
  dato("Horario:", "FLEXIBLE DE ACUERDO CON EL REQUERIMIENTO DE LA PRESTACIÓN DEL SERVICIO"),
  dato("Vence el día", "30 DE ABRIL DEL 2025"),
  parrafo(
    "Entre los suscritos a saber: **DIANA PATRICIA VALENCIA VANEGAS,** identificado con la cédula de ciudadanía N° **43.827.621,** persona mayor de edad, actuando como Representante Legal de la Empresa **CLASE ALPHA S.A.S**, con número de NIT. 901153061-4, quien para efectos del presente contrato y su interpretación se denominará **EL CONTRATANTE**, y por otro lado, el Señor(a) {{nombre_completo}}, **EL CONTRATISTA,** persona también mayor de edad, en capacidad de goce y ejercicio, domiciliado(a) en la ciudad {{ciudad}}, identificado con cédula de ciudadanía N° {{cedula}}, quien para efectos de interpretación en el presente contrato se denominará **EL CONTRATISTA,** bajo la voluntad entre ambas partes, han convenido celebrar el presente **CONTRATO DE PRESTACIÓN DE SERVICIOS DE ATENCIÓN DE ASAMBLEAS PARA LA EMPRESA CLASE ALPHA S.A.S. INFERIOR A 3 MESES,** el cual es regulado por las disposiciones legales del artículo 1495 del Código Civil y demás normas sobre la materia de contratos en especial las siguientes cláusulas:"
  ),
  parrafo(
    "**PRIMERA. OBJETO: EL CONTRATISTA,** en su calidad de tal, respectivamente, de manera independiente, es decir, sin que exista subordinación, horario y dependencia laborales, además, usando sus propios medios, se compromete a ejecutar, y realizar todas las actividades propias del servicio contratado a favor del **CONTRATANTE** así: **(a)**. Habilitar y manipular la plataforma de SISTEVOT y ZOOM **(b)** Realizar el registro de asistencia al inicio de la reunión y en caso de los operarios virtuales apoyar con pruebas de sonido **(c)** Apoyar los momentos de la votación electrónica a través de SISTEVOT **(d)** Subir informes a la plataforma de Prestadores en cada servicio al que asista y las evidencias de entrega de documentos al grupo **(e)** Suministrar la documentación pertinente para el cumplimiento de todas las disposiciones legales. **(f)** Brindar a los usuarios toda la asesoría que requieran para la prestación del servicio **(g)** Garantizar la grabación del audio **(h)** Desarrollo del resumen del acta para los operarios virtuales y registro del soporte telefónico **(I)** Apoyar a los demás operarios que asistan al servicio indiferentes de los roles asignados **(J)** Comunicar e informar oportunamente cualquier daño, novedad o falla que surjan con los equipos y en el momento de prestar el servicio **(k)** Dejar los equipos debidamente empacados y organizados, adjuntando la evidencia y la ubicación de los mismos en cada unidad **(l)** Todas las demás funciones que el CONTRATANTE crea pertinente. El **CONTRATANTE,** hace entrega de documentos, materiales y/o elementos requeridos al **CONTRATISTA,** Accesos y claves a todos los usuarios de las plataformas requeridas para la prestación del servicio de la empresa, insumos y materiales de trabajo"
  ),
  parrafo(
    "**SEGUNDA. PRECIO U HONORARIOS:** El valor pactado entre partes por concepto de precio u honorarios por los servicios profesionales prestados en los meses de Febrero, Marzo y Abril será de la siguiente manera: Ochenta y dos mil pesos **($82,000)** por un servicio de 7 horas de asamblea presencial, Setenta mil pesos **($70,000)** por un servicio de 6 horas de asamblea virtual y con un valor de hora extra por Once mil doscientos pesos **($11,200).**"
  ),
  parrafo(
    "**TERCERA. DURACIÓN Y FORMA DE TERMINACIÓN:** Anudado a la cláusula segunda y bajo la voluntad de las partes, el presente contrato celebrado tendrá un término inferior a los 90 días contado a partir de la firma del presente contrato con el(a) **CONTRATISTA;** el presente contrato de prestación de servicios tendrá como inicio a los servicios en la fecha pactada en la parte superior de este contrato y finalizará culminados los servicios de la prestación de las asambleas. **PARÁGRAFO UNO:** Podrá el **CONTRATANTE,** dar por terminado el presente contrato por los siguientes motivos, 1.) Por faltar a un ++evento efectivamente programado con el CONTRATISTA++, sólo será justificable por fuerza mayor y/o caso fortuito, en el cual, el CONTRATISTA, allegará las pruebas pertinentes, mismas que serán evaluadas por el CONTRATANTE, para la toma de decisiones conforme a lo aquí pactado en el presente contrato. 2.) No entregar en el tiempo pactado los informes, medios o resultados, solicitados en el presente acuerdo de voluntades. 3.) Tener poco o nada de conocimiento (idoneidad) en la prestación del servicio a realizar, 4.) Irrespetar la sana convivencia con los demás colaboradores de la entidad y en el lugar donde se encuentre ejecutando la prestación del servicio contratado, 5.) Hacer caso omiso a las sugerencias dadas por el CONTRATANTE o a quien se delegue 6.) Llegar en estado de alicoramiento, alucinógenos al lugar donde realizará la prestación del servicio."
  ),
  parrafo(
    "**CUARTA:** las partes acuerdan, que en caso de presentarse demora en el pago de los honorarios por no tener en el momento los recursos económicos para realizar el mismo, la **CONTRATISTA** en el presente escrito manifiesta bajo su voluntad otorgar al **CONTRATANTE,** cinco días más a la fecha de pago para recoger los dineros y proceder con el pago. **PARÁGRAFO 1:** Podrá el **CONTRATANTE,** retener el pago de honorarios al **CONTRATISTA,** por lo siguiente: 1. El Cien por ciento del honorario quincenal, por la no entrega de los informes que haya a lugar para con la entidad. 2. No presentar las obligaciones correspondientes de cada servicio."
  ),
  parrafo(
    "**QUINTA. - OBLIGACIONES: El CONTRATANTE** deberá facilitar acceso a la información y elementos que sean necesarios, de manera oportuna, para la debida ejecución del objeto del presente contrato, cubrir el monto de los honorarios conforme a lo estipulado en el presente instrumento y cumpliendo los requisitos de ley. Por su parte, **El CONTRATISTA** deberá cumplir en forma eficiente y oportuna con los trabajos encomendados y aquellas obligaciones que se generen de acuerdo con la naturaleza del servicio, es decir, Obrar con diligencia en los asuntos a él encomendados; Resolver las inquietudes con la mayor celeridad; Realizar un informe general de sus ejecuciones realizadas a la empresa, cuidar de toda la documentación entregada. Frente a lo anterior, acuerdan las partes, realizar reuniones presenciales y/o virtuales que se llevarán a cabo conforme lo organice la entidad contratante, se deja claro que las mismas se realizarán durante el horario normal en que la sociedad desarrolla su objeto social, como también la entrega de los informes pertinentes. **PARÁGRAFO:** Las partes además aceptan que para efectos de actualización en el desarrollo de las actividades que la empresa exige, las reuniones, capacitaciones, talleres, se programan con antelación, la cual entre las partes acordarán las fechas y horas pertinentes para que se lleven a cabo, ++respetando siempre la disposición del Contratista, por cuanto se habla de un contrato de prestación de servicios, donde no existe una relación laboral entre partes.++"
  ),
  parrafo(
    "**SEXTA. SUPERVISIÓN: El CONTRATANTE** o quien se delegue para tal fin, supervisará la ejecución del servicio encomendado, y podrá formular las observaciones del caso, para ser analizadas juntamente con **El CONTRATISTA**."
  ),
  parrafo(
    "**SÉPTIMA. - TERMINACIÓN**. El presente contrato terminará 1. Por cumplirse el tiempo pactado para la prestación del servicio. 2. por acuerdo entre las partes, y, 3. unilateralmente por el incumplimiento de las obligaciones derivadas del contrato conforme a la cláusula tercera del presente documento."
  ),
  parrafo(
    "**OCTAVA. - INDEPENDENCIA**: **El CONTRATISTA** actuará por su cuenta, con autonomía y sin que exista relación laboral, ni subordinación con **El CONTRATANTE; LA CONTRATISTA** se limitará por la naturaleza del contrato aquí firmado, a cumplir con los acuerdos que entre partes llegaron."
  ),
  parrafo(
    "**NOVENA: EL CONTRATANTE** estará obligado con el pago oportuno de los honorarios pactados y en caso de ser efectivo poder usar en los casos que se requiera, la prórroga otorgada para la Contratista, misma que se encuentra descrita taxativamente en este contrato."
  ),
  parrafo(
    "**DÉCIMA - CESIÓN**: **El CONTRATISTA** no podrá ceder parcial ni totalmente la ejecución del presente contrato a un tercero, sin la previa, expresa y escrita autorización del **CONTRATANTE**."
  ),
  parrafo(
    "**DÉCIMA PRIMERA. DOMICILIO CONTRACTUAL:** Para todos los efectos legales, entre las partes se acuerda como domicilio contractual la ciudad de Envigado - Antioquia."
  ),
  parrafo(
    "**DÉCIMA SEGUNDA:** El presente contrato se pacta en las anteriores formas porque se trata de un área, donde EL CONTRATISTA, se obliga a realizar su prestación del servicio en beneficio del **CONTRATANTE.**"
  ),
  parrafo(
    "**DÉCIMA TERCERA:** El presente contrato después de la firma de las partes, deja sin efecto y validez cualquier documento o acuerdo verbal realizado y firmado con anterioridad entre las partes."
  ),
  parrafo(
    "**DÉCIMA CUARTA. MÉRITO EJECUTIVO:** El presente contrato presta mérito ejecutivo con la sola manifestación de las partes, en el entendido que se indique que una de las mismas lo ha incumplido total o parcialmente, sin necesidad de requerimiento alguno, al cual renuncian las partes en el presente contrato a cualquier declaración de aviso, manifestación que se entiende realizada con la mera presentación de la demanda, conforme a los artículos 422 y siguientes del C.G.P."
  ),
  parrafo(
    "**DÉCIMA QUINTA: CLÁUSULA COMPROMISORIA.** Toda controversia o diferencia relativa a este contrato, su ejecución y liquidación, se resolverá en primera medida en un centro de conciliación en Derecho del Valle de Aburrá del departamento de Antioquia conforme a la ley 640 de 2001 en materia civil - comercial y/o demás normas concordantes en conciliación, en caso de no existir ánimo conciliatorio entre las partes, se abocará a la Jurisdicción Civil – Comercial de la Ciudad de Envigado para que dirima el Conflicto que se pueda presentar entre las partes."
  ),
  parrafo(
    "**DÉCIMA SEXTA: ACUERDO DE USO DE UNIFORME EMPRESARIAL.** EL CONTRATANTE proporcionará el uniforme siempre y cuando lo considere necesario. EL CONTRATISTA se compromete al uso del uniforme solo cuando debe ser utilizado durante las horas de trabajo y mientras se presta el servicio y no fuera de este horario en ningún contexto. El CONTRATISTA se compromete a no realizar ninguna modificación al uniforme sin el consentimiento expreso. El no cumplimiento de las disposiciones y la no devolución del chaleco mencionadas en este acuerdo puede resultar en afectaciones en el pago y/o medidas disciplinarias, de conformidad con las políticas internas de la Empresa y la legislación laboral aplicable en Colombia. En caso de la devolución del chaleco se pone a consideración por parte del CONTRATANTE de acuerdo a las condiciones en que entrega el CONTRATISTA el uniforme empresarial."
  ),
  parrafo(
    "**DÉCIMA SÉPTIMA: PÓLIZA.** EL CONTRATANTE se compromete a realizar de manera oportuna los pagos a la póliza con la empresa aseguradora asimismo, a la inscripción de la misma para cada servicio que se presente. La póliza de seguro cubrirá cualquier incidente que ocurra durante la prestación del servicio (accidentes netamente laborales, es decir, a raíz del servicio). EL CONTRATANTE se compromete a proporcionar una copia de la póliza de seguro. EL CONTRATISTA se compromete a notificar a la CONTRATANTE de inmediato sobre cualquier incidente que pueda dar lugar a una reclamación bajo la póliza de seguro."
  ),
  parrafo(
    "En señal de asentimiento las partes suscriben el presente documento en dos ejemplares del mismo tenor, a los 01 días del mes de Febrero del año 2025."
  ),
  {
    tipo: "firma",
    texto: "**DIANA PATRICIA VALENCIA VANEGAS**\n**C.C. 43.827.621**\n**EL CONTRATANTE**",
    etiqueta: null,
    ancho: "medio",
    firma: null,
  },
  {
    tipo: "firma",
    texto: "**NOMBRE: {{nombre_completo}}**\n**C.C. {{cedula}}**\n**EL CONTRATISTA**",
    etiqueta: null,
    ancho: "medio",
    firma: "firma",
  },
];

export const MODELO_CONTRATO: Omit<PlantillaContratoEntrada, "anio"> = {
  nombre: "Prestación de servicios - Atención de asambleas",
  descripcion: "Pasado del PDF «CONT. PRESTACIÓN DE SERVICIOS PRESTADORES».",
  activo: false,
  bloques: BLOQUES,
  campos: CAMPOS,
};
