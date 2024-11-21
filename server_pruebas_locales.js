const express = require('express');
const bodyParser = require('body-parser');
const { handler } = require('./index');

const app = express();
const port = 8080; // Puerto donde ejecutaremos el servidor local

// Middleware para procesar JSON
app.use(bodyParser.json());

app.post('/alexa', (req, res) => {
    // Manda la solicitud al handler configurado en index.js
    handler(req.body, {
        succeed: function(response) {
            res.json(response);
        },
        fail: function(error) {
            console.error('Error al procesar la solicitud:', error);
            res.status(500).send('Hubo un problema al procesar la solicitud.');
        }
    });
});

app.listen(port, () => {
    console.log(`Servidor Express ejecutándose en http://localhost:${port}`);
});