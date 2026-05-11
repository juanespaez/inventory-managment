# MISION: Algoritmo de cuanto sacar todo los dias "insumo diario" - chef
- 1ra vez: El programa recomienda sacar una cantidad n de la bodega 
- n tiene que ser equivalente a la sobra del dia anterior mas lo recomendado. ejemplo=> si ayer se sacaron 10 papas se vendieorn 7 sobran 3. El dia siguinete no son 10 papas sino 7 dandole prioridad a las 3 que sobraron. 
- Seguir el concepto FIFO (First In First Out) para que no se dañen los productos.
- Cuanto sacar todos los dias? Rta: Basarse en datos del restaurante. 
- Lo que sacan basado en sus best sellers. Eso esta en el historial. 
- Definir modelo: se quiere predecir cuanto producto sacar.
- Debe de estar en conexion real con los ventas en live. Ejemplo => El modelo dijo que ese dia se vendian 10 papas, recomienda sacar 13 por si acaso. pero son las 6pm tuvo altas ventas y ya vendio 10 de las 13 y parece ser que la tendencia dice que se venderan mas, por ende debe de mandar una alerta de que se necesitan mas para sellar el dia. 
- Se debe de crear un algortimo que entregue todos lso alimnetos del restaurante y cada alimento tenga su propia probabilidad de uso dependiente e independiente asi el programa recomeinda cuales sacar basado en esa probabilidad y un umbral basado en el negocio. 

# MISION: Preparacion de platos basados en tiempo - chef
- cada plato tiene un tiempo de preparacion. Dependiendo de la comida se debe de preparar con anticipacion. Ejemplo => Si un plato se tarda 30 minutos en preparar, se debe de preparar 30 minutos antes de que el cliente lo pida. 

# MISION: - manager