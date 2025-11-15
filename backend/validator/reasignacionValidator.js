import { body, param } from 'express-validator';
import { validationResult } from 'express-validator';

export const validarReasignacion = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('ID de turno inválido'),
  
  body('clinicaDestinoId')
    .notEmpty()
    .withMessage('La clínica de destino es obligatoria')
    .isInt({ min: 1 })
    .withMessage('ID de clínica destino inválido'),
  
  body('motivoReasignacion')
    .notEmpty()
    .withMessage('El motivo de reasignación es obligatorio')
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('El motivo debe tener entre 10 y 1000 caracteres')
    .escape(),
  
  body('observaciones')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Las observaciones no pueden exceder 1000 caracteres')
    .escape(),
  
  // Middleware para manejar errores de validación
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        mensaje: 'Errores de validación',
        errores: errors.array() 
      });
    }
    next();
  }
];