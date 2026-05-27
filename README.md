# Basic CRUD Backend Server Implementation in ExpressJS

A basic, schema-less, CRUD backend server implemented in ExpressJS

> Next update: Dockerize the server with a NoSQL DB (MongoDB most probably)

## Installation

After cloning the repository

```bash
cd basic-express-js-crud-backend
npm install .
```

## Starting the Server

Start the server with:

```bash
npm start
```

If successful, the server listens to HTTP requests on port 3000:

```text
> basic-express-js-crud-backend@1.0.0 start
> node app.js

Listening on port 3000
```

An empty `items` array is created in-memory:

```bash
curl http://localhost:3000/items
```
```json
[]
```

## POST

We can create a new JSON object by using the HTTP POST request:

```bash
curl -X POST http://localhost:3000/items -H 'Content-Type: application/json' -d '{"answer": 42}'
```

The server returns the POST'd JSON object back along with a unique `id`:

```json
{"answer":42,"id":"921c2f33-47a8-444a-b980-cffc040f28a0"}
```

The server owns the assignment of the `id` property; The server resets any custom `id` values in the request body:

```bash
curl -X POST http://localhost:3000/items -H 'Content-Type: application/json' -d '{"id": "whatever", "trick": "treat"}'
```
```json
{"id":"aced0f67-06dd-41fe-a901-c7393d5b8c1b","trick":"treat"}
```

Nested objects is allowed. Also, User can POST an Array of objects:

```bash
response=$(curl -X POST http://localhost:3000/items -H 'Content-Type: application/json' -d '[{"foo": "bar", "id": "whatever"}, {"baz": [{"hello": "world"}]}]')
```

Piping to `jq` formats the JSON reply:

```bash
echo $response | jq '.'
```
```json
[
  {
    "foo": "bar",
    "id": "98c4cf55-c4c3-4003-8547-5a19d83b3e10"
  },
  {
    "baz": [
      {
        "hello": "world"
      }
    ],
    "id": "10fac24b-f6de-457f-90f9-a706a08a1492"
  }
]
```
> Note that the server reset the value of `id` of `{"foo": "bar", "id": "whatever"}` object

POSTing empty objects, or objects with `id`-only property is considered a Bad Request:

```bash
curl -X POST http://localhost:3000/items -H 'Content-Type: application/json' -d '{"id": "whatever"}'
# or
curl -X POST http://localhost:3000/items -H 'Content-Type: application/json' -d '{}'
```

In both cases, the server responds with status code 400 (Bad Request) and a JSON object with the following error message:

```json
{"error":"Empty JSON object is not allowed"}
```

## GET

Sending a GET request to `/items` returns all POST'd `items`

```bash
curl -s http://localhost:3000/items | jq '.'
```
```json
[
  {
    "answer": 42,
    "id": "921c2f33-47a8-444a-b980-cffc040f28a0"
  },
  {
    "id": "aced0f67-06dd-41fe-a901-c7393d5b8c1b",
    "trick": "treat"
  },
  {
    "foo": "bar",
    "id": "98c4cf55-c4c3-4003-8547-5a19d83b3e10"
  },
  {
    "baz": [
      {
        "hello": "world"
      }
    ],
    "id": "10fac24b-f6de-457f-90f9-a706a08a1492"
  }
]
```

Or, we can GET request a specific item/object by supplying its `id` as a path parameter

```bash
curl http://localhost:3000/items/98c4cf55-c4c3-4003-8547-5a19d83b3e10
```
```json
{"foo":"bar","id":"98c4cf55-c4c3-4003-8547-5a19d83b3e10"}
```

Sending a GET request to a non-existent `id` yields status code 404 and a JSON response with an error message:

```bash
curl http://localhost:3000/items/c18655ac-55b4-4850-817b-020e45905fda
```
```json
{"error":"Item not found","id":"c18655ac-55b4-4850-817b-020e45905fda"}
```

## PUT

The PUT request can be used to update an existing item through its `id`

```bash
# changing {"answer": 42} -> {"answer": "*"}
curl -X PUT http://localhost:3000/items/921c2f33-47a8-444a-b980-cffc040f28a0 -H 'Content-Type: application/json' -d '{"answer": "*"}'
```

The server responds with the updated object

```json
{"answer":"*","id":"921c2f33-47a8-444a-b980-cffc040f28a0"}
```

Confirm that it is updated by sending a GET request

```bash
curl http://localhost:3000/items/921c2f33-47a8-444a-b980-cffc040f28a0
```
```json
{"answer":"*","id":"921c2f33-47a8-444a-b980-cffc040f28a0"}
```

If item's `id` doesn't exist, the server responds with status code 404 and a JSON object with an error message:

```bash
curl -X PUT http://localhost:3000/items/c18655ac-55b4-4850-817b-020e45905fda -H 'Content-Type: application/json' -d '{"dummy": "data"}'
```
```json
{"error":"Item not found","id":"c18655ac-55b4-4850-817b-020e45905fda"}
```

## DELETE

We can DELETE an item by its `id`

```bash
# deleting {"trick": "treat"}
curl -X DELETE http://localhost:3000/items/aced0f67-06dd-41fe-a901-c7393d5b8c1b -w "Status code: %{http_code}"
```

Server responds with status code 204 when successful

```text
Status code: 204
```

Confirm by sending a GET request to the deleted item's `id`

```bash
curl http://localhost:3000/items/aced0f67-06dd-41fe-a901-c7393d5b8c1b
```
```json
{"error":"Item not found","id":"aced0f67-06dd-41fe-a901-c7393d5b8c1b"}
```

Attempts to DELETE an already deleted or a non-existing item results in a 404 error code and a JSON object with the error message:

```bash
curl http://localhost:3000/items/aced0f67-06dd-41fe-a901-c7393d5b8c1b
```
```json
{"error":"Item not found","id":"aced0f67-06dd-41fe-a901-c7393d5b8c1b"}
```

We can also send a DELETE request for all-items

```bash
curl -X DELETE http://localhost:3000/items -w "Status code: %{http_code}"
```
```text
Status code: 204
```

```bash
curl http://localhost:3000/items
```
```json
[]
```

Successive all-items deletion request is considered an idempotent operation

```bash
curl -X DELETE http://localhost:3000/items -w "Status code: %{http_code}"
```
```text
Status code: 204
```

```bash
curl http://localhost:3000/items
```
```json
[]
```
