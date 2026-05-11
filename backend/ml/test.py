# En este folder se hara logica y uso de ml para el proyecto. 
# Algoritmo es un paso a paso para resolver un problema.
#      - operaciones, condicionales, bucles, etc.
# ejemplo
# l = [1, 2, 3, 4, 5]

# def busquedaNumero(numero):
#     busqueda = numero
#     for i in l:
#         if i == busqueda:
#             print("numero encontrado")
#         else : return print("numero no encontrado")


# print(busquedaNumero(3))

# MISION: Predecir basado en compras pasadas que cantidad 
# de producto se debe comprar.

#MISION: Algoritmo de cuanto sacar todo los dias "insumo diario"
# 1ra vez: El programa recomienda sacar una cantidad n de la bodega 

time = 10

class chef:
    def __init__(self, name, time):
        self.name = name
        self.time = time
        self.plate_number = 0

    def preparar(self):
        print(f"{self.name} esta preparando")
        time.sleep(self.time)
        print(f"{self.name} termino de preparar")

class pedido:
    def __init__(self, name, time_to_cook):
        self.name = name
        self.time_to_cook = time_to_cook
       

    def preparar(self):
        print(f"{self.name} esta preparando")
        time.sleep(self.time)
        print(f"{self.name} termino de preparar")

chef1 = chef("chef1", 10)
pedido1 = pedido("pedido1", 5)

if pedido1 == True:
    chef1.time = chef1.time - pedido1.time_to_cook
    print(chef1.time)
