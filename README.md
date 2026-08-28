# Simple CRUD Backend Implementation

A simple, schema-less, and fully containerized CRUD backend with a NoSQL Database.

The backend is composed of an ExpressJS HTTP server that saves and fetches the CRUD requests to and from a MongoDB that has a persistent volume on the Docker Host.

---

## Table of Contents
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [About Containers Networking](#about-containers-networking)
- [Starting the Backend](#starting-the-backend)
- [CRUD Operations](#crud-operations)
  - [POST](#post)
  - [GET](#get)
  - [PUT](#put)
  - [DELETE](#delete)
- [Tearing down the Backend](#tearing-down-the-backend)
- [Database Volume Persistence](#database-volume-persistence)
- [Tips for Development and/or Debugging](#tips-for-development-andor-debugging)

## Prerequisites

* Docker Engine v20.10+
* Docker Compose plugin v2.22+

## Installation

After cloning the repository

1. Go into the directory
```
$ cd simple-crud-backend
```

2. Create `.env` file with your custom init DB credentials and network-related environment variables
```
$ cat <<'__EOF__' > .env
DB_USERNAME="admin"
DB_PASSWORD="admin"
DB_PORT="27017"
DB_URI="mongodb://${DB_USERNAME}:${DB_PASSWORD}@mongodb:${DB_PORT}"
EXPRESSJS_HOST_PORT="3000"
EXPRESSJS_CONTAINER_PORT="3000"
__EOF__
```

> The `EXPRESSJS_HOST_PORT` and `EXPRESSJS_CONTAINER_PORT` are optional anyways, and both will default to 3000 (in `compose.yaml`) if not set in this `.env` file.

## About Containers Networking

The hostname `mongodb` in `DB_URI=...@mongodb` is the service name of MongoDB as in the `compose.yaml`, and it would be resolvable by the `expressjs` Service Container when it starts due to an entry for Docker's embedded DNS `127.0.0.11` in its `/etc/resolv.conf` that resolves all containers that share a user-defined network by their names.

By default, Docker Compose creates a user-defined bridge network and connects all services to it for such reason, but this only happens if user didn't define one beforehand. In our case, a user-defined bridge network named `backend` was explicitly defined in `compose.yaml` to connect MongoDB and ExpressJS services, hence the service name resolution will be possible.

The `backend` bridge network is flagged as `internal` to block external access to the `mongodb` Service Container. On the other hand, the `expressjs` Service Container has additional `proxy` network which enables the Container ports to be published on the Host.

```yaml
services:
  expressjs:
    ...
    networks:
      - proxy
      - backend

  mongodb:
    ...
    networks:
      - backend

networks:
  proxy: {}
  backend:
    internal: true
```

> The `proxy` network currently has no other services beside `expressjs`. It can be used with a Reverse Proxy server e.g. NGINX.

## Starting the Backend

Make sure you're in the `simple-crud-backend` directory since Docker Compose looks for `compose.yaml`.

Compose the Microservices

```
$ docker compose up --detach
```

The `expressjs` Service Container waits until `mongodb` passes a health check (accepts connections)

```text
[+] up 6/6
 ✔ Network simple-crud-backend_backend       Created
 ✔ Network simple-crud-backend_proxy         Created
 ✔ Volume simple-crud-backend_mongo_configdb Created
 ✔ Volume simple-crud-backend_mongo_db       Created
 ✔ Container simple-crud-backend-mongodb-1   Healthy       <<<<<
 ✔ Container simple-crud-backend-expressjs-1 Started
```

```
$ docker compose ps
NAME                              IMAGE                           COMMAND                  SERVICE     CREATED          STATUS                    PORTS
simple-crud-backend-expressjs-1   simple-crud-backend-expressjs   "docker-entrypoint.s…"   expressjs   11 seconds ago   Up 5 seconds              0.0.0.0:3000->3000/tcp, [::]:3000->3000/tcp
simple-crud-backend-mongodb-1     mongo:7.0                       "docker-entrypoint.s…"   mongodb     11 seconds ago   Up 10 seconds (healthy)
```

If so, the ExpressJS server listens to HTTP requests on port 3000 and will connect to the MongoDB through the created `backend` bridge network

```
$ docker compose logs expressjs
expressjs-1  |
expressjs-1  | > simple-crud-backend@1.1.0 start
expressjs-1  | > node app.js
expressjs-1  |
expressjs-1  | Listening on port 3000
expressjs-1  | Connected to DB
```

## CRUD Operations

### POST

We can create a new JSON object by using the HTTP POST request

```
$ curl -X POST http://localhost:3000/items -H 'Content-Type: application/json' -d '{"answer": 42}'
```

The backend returns the POST'd JSON object back along with a unique `id`:

```json
{"answer":42,"id":"6a915c2046923cea84ad9661"}
```

MongoDB owns the assignment of the `id` properties; The backend resets any custom `id` or `_id` values in the request body

```
$ curl -X POST http://localhost:3000/items -H 'Content-Type: application/json' -d '{"id": "foo", "_id": "bar", "trick": "treat"}'
{"trick":"treat","id":"6a915c2a46923cea84ad9662"}
```

Nested objects is allowed. Also, User can POST an Array of objects:

```
$ response=$(curl -s -X POST http://localhost:3000/items -H 'Content-Type: application/json' -d '[{"foo": "bar", "id": "whatever"}, {"baz": [{"hello": "world"}]}]')
```

Pipe it to `jq` to format the JSON reply:

```
$ echo "$response" | jq '.'
[
  {
    "foo": "bar",
    "id": "6a915c8446923cea84ad9663"
  },
  {
    "baz": [
      {
        "hello": "world"
      }
    ],
    "id": "6a915c8446923cea84ad9664"
  }
]
```
> Notice that the backend reset the value of `id` of `{"foo": "bar", "id": "whatever"}` object

POSTing empty objects, or objects with `id`/`_id`-only properties is considered a Bad Request

```
$ curl -X POST http://localhost:3000/items -H 'Content-Type: application/json' -d '{"id": "foo", "_id": "bar"}'
# or
$ curl -X POST http://localhost:3000/items -H 'Content-Type: application/json' -d '{}'
```

In both cases, the server responds with status code 400 (Bad Request) and a JSON object with the following error message

```json
{"error":"Empty JSON object is not allowed"}
```

### GET

Sending a GET request to `/items` returns all POST'd `items`

```
$ curl -s http://localhost:3000/items | jq '.'
[
  {
    "answer": 42,
    "id": "6a915c2046923cea84ad9661"
  },
  {
    "trick": "treat",
    "id": "6a915c2a46923cea84ad9662"
  },
  {
    "foo": "bar",
    "id": "6a915c8446923cea84ad9663"
  },
  {
    "baz": [
      {
        "hello": "world"
      }
    ],
    "id": "6a915c8446923cea84ad9664"
  }
]
```

Or, we can GET request a specific item/object by supplying its `id` as a path parameter

```
$ curl http://localhost:3000/items/6a915c8446923cea84ad9663
{"foo":"bar","id":"6a915c8446923cea84ad9663"}
```

Sending a GET request to a non-existent `id` yields status code 404 and a JSON response with an error message

```
$ curl http://localhost:3000/items/aaabbbcccdddeeefff000000
{"error":"Item not found","id":"aaabbbcccdddeeefff000000"}
```

### PUT

The PUT request can be used to update an existing item through its `id`

```
# changing {"answer": 42} -> {"answer": "*"}
$ curl -X PUT http://localhost:3000/items/6a915c2046923cea84ad9661 -H 'Content-Type: application/json' -d '{"answer": "*"}'
```

The server responds with success (`"modifiedCount":1`)

```json
{"acknowledged":true,"modifiedCount":1,"upsertedId":null,"upsertedCount":0,"matchedCount":1}
```

Confirm that it is updated by sending a GET request

```
$ curl http://localhost:3000/items/6a915c2046923cea84ad9661
{"answer":"*","id":"6a915c2046923cea84ad9661"}
```

If item's `id` doesn't exist, the server responds with status code 404 and a JSON object with an error message

```
$ curl -X PUT http://localhost:3000/items/aaabbbcccdddeeefff000000 -H 'Content-Type: application/json' -d '{"dummy": "data"}'
{"error":"Item not found","id":"aaabbbcccdddeeefff000000"}
```

### DELETE

We can DELETE an item by its `id`

```
# deleting {"trick": "treat"}
$ curl -X DELETE http://localhost:3000/items/6a915c2a46923cea84ad9662 -w "Status code: %{http_code}"
```

Server responds with status code 204 when successful

```text
Status code: 204
```

Confirm by sending a GET request to the deleted item's `id`

```
$ curl http://localhost:3000/items/6a915c2a46923cea84ad9662
{"error":"Item not found","id":"6a915c2a46923cea84ad9662"}
```

Attempts to DELETE an already deleted or a non-existing item results in a 404 error code and a JSON object with an error message

```
$ curl -X DELETE http://localhost:3000/items/6a915c2a46923cea84ad9662 -w "Status code: %{http_code}"
{"error":"Item not found","id":"6a915c2a46923cea84ad9662"}
Status code: 404
```

We can also send a DELETE request for all-items

```
$ curl -X DELETE http://localhost:3000/items -w "Status code: %{http_code}"
Status code: 204
```

Confirm an empty DB

```
$ curl http://localhost:3000/items
[]
```

Successive all-items deletion yields same result

```
$ curl -X DELETE http://localhost:3000/items -w "Status code: %{http_code}"
Status code: 204
```

Re-confirm the empty DB

```
$ curl http://localhost:3000/items
[]
```

## Tearing down the Backend

Make sure you're in the `simple-crud-backend` directory since Docker Compose looks for `compose.yaml`.

To temporarily stop the backend, run `docker compose stop`

```
$ docker compose stop
[+] stop 2/2
 ✔ Container simple-crud-backend-expressjs-1 Stopped
 ✔ Container simple-crud-backend-mongodb-1   Stopped
```

To resume, run `docker compose start`

```
$ docker compose start
[+] start 2/2
 ✔ Container simple-crud-backend-mongodb-1   Healthy
 ✔ Container simple-crud-backend-expressjs-1 Started
```

To tear down and do full cleanup in one shot, instead do

```
$ docker compose down --volumes --rmi local
[+] down 7/7
 ✔ Container simple-crud-backend-expressjs-1  Removed
 ✔ Container simple-crud-backend-mongodb-1    Removed
 ✔ Image simple-crud-backend-expressjs:latest Removed
 ✔ Network simple-crud-backend_proxy          Removed
 ✔ Network simple-crud-backend_backend        Removed
 ✔ Volume simple-crud-backend_mongo_configdb  Removed
 ✔ Volume simple-crud-backend_mongo_db        Removed
```

## Database Volume Persistence

The `mongo:7.0` image defines two Anonymous Volumes ([see its Dockerfile](https://github.com/docker-library/mongo/blob/7c24b37b8e53a41b56c450b653c582ff7c3f7fcb/7.0/Dockerfile#L111)). The problem with these Anonymous Volumes is that they won't get attached again when Docker Compose is stopped with `docker compose down` and recreated with `docker compose up`, thus no persistence is achieved, and worse, leaving stale Volumes on the Docker Host (if forgot to cleanup volumes too with `docker compose down --volumes`).

That said, the MongoDB Service Container is explicitly attached to two Named Volumes in the `compose.yaml` to avoid automatic creation of such Anonymous Volumes and to achieve the desired persistency.

```yaml
services:
  mongodb:
    image: mongo:7.0
    ...
    volumes:
      - mongo_db:/data/db
      - mongo_configdb:/data/configdb

volumes:
  mongo_db: {}
  mongo_configdb: {}
```

## Tips for Development and/or Debugging

We can start the ExpressJS server in hot-reloading mode by executing `docker compose watch`.

The Docker Compose Watch feature combines the best of both old workarounds:
  * Bind Mounting the source code (i.e. `./src/*`) on the Host to the Service Container
  * Installing `nodemon` as an additional NodeJS library for Hot-Reloading then running the Container in a development environment (`NODE_ENV=development`)

Docker Compose Watch synchrnoizes every changed file on the Host with the Container, and then it restarts the Service container (`action: sync+restart`), thus no need to install `nodemon` as an extra library, nor setting up Bind Mounts.

The feature only requires the Docker Compose plugin to be v2.22+, which is likely the case if your installation/update of Docker Compose plugin was done after Sep 2023.

```
$ docker compose version
Docker Compose version v5.3.1
```

The `compose.yaml` was already prepared for this. After starting in Watch mode, it would watch for changes in `./src` directory, and it would restart the `expressjs` Service Container upon detecting changes in the source code (e.g. `./src/app.js`) on the Host. The changes are then sync'd with (copied to) the `expressjs` Service Container.

```yaml
services:
  expressjs:
    ...
    develop:
      watch:
        - action: sync+restart
          path: ./src
          target: /app
```