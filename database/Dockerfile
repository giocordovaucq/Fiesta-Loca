FROM postgres:16-alpine

LABEL project="Fiesta Loca - Sistema de Administracion de Eventos"
LABEL maintainer="Equipo Ingenieria de Software - Universidad Cuauhtemoc Queretaro"

# Copia el esquema relacional y los datos semilla dentro de la imagen Docker
COPY init.sql /docker-entrypoint-initdb.d/01-init.sql

EXPOSE 5432
