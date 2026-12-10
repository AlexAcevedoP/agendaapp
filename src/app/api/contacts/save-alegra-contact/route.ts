import { NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const contactData = await request.json();
    
    if (!contactData.id || !contactData.c_id_alegra) {
      const errorMsg = 'ID de contacto es requerido';
      return NextResponse.json(
        { error: errorMsg },
        { status: 400 }
      );
    }

    let connection;
    try {
      const pool = getDbPool();
      connection = await pool.getConnection();
    } catch (error) {
      const dbError = error as Error;
      return NextResponse.json(
        { 
          error: 'Error de conexión a la base de datos', 
          details: dbError.message,
          stack: process.env.NODE_ENV === 'development' ? dbError.stack : undefined
        },
        { status: 500 }
      );
    }

    try {
      const [existing] = await connection.query(
        'SELECT id FROM app_fd_alegra_contacts WHERE id = ?',
        [contactData.id]
      );

      const now = new Date();
      const user = 'system';
      
      if (Array.isArray(existing) && existing.length > 0) {
        await connection.query(
          `UPDATE app_fd_alegra_contacts SET 
            c_id_alegra = ?,
            c_rol = ?,
            c_name = ?,
            c_apellidos = ?,
            c_email = ?,
            c_phone = ?,
            c_address = ?,
            c_city = ?,
            c_department = ?,
            c_nit = ?,
            c_tipo_identificacion = ?,
            c_kindofperson = ?,
            c_full_name = ?,
            c_fecha_nacimiento = ?,
            c_prestador_servicios = ?,
            c_latitud = ?,
            c_longitud = ?,
            dateModified = ?,
            modifiedBy = ?
          WHERE id = ?`,
          [
            contactData.c_id_alegra,
            contactData.c_rol,
            contactData.c_name,
            contactData.c_apellidos,
            contactData.c_email,
            contactData.c_phone,
            contactData.c_address,
            contactData.c_city,
            contactData.c_department,
            contactData.c_nit,
            contactData.c_tipo_identificacion,
            contactData.c_kindofperson,
            contactData.c_full_name,
            contactData.c_fecha_nacimiento,
            contactData.c_prestador_servicios ? 1 : 0,
            contactData.c_latitud,
            contactData.c_longitud,
            now,
            user,
            contactData.id
          ]
        );
      } else {
        await connection.query(
          `INSERT INTO app_fd_alegra_contacts (
            id, c_id_alegra, c_rol, c_name, c_apellidos, c_email, c_phone, 
            c_address, c_city, c_department, c_nit, c_tipo_identificacion, 
            c_kindofperson, c_full_name, c_fecha_nacimiento, c_prestador_servicios,
            c_latitud, c_longitud, dateCreated, createdBy, createdByName, 
            modifiedBy, modifiedByName, dateModified, is_deleted
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
          [
            contactData.id,
            contactData.c_id_alegra,
            contactData.c_rol,
            contactData.c_name,
            contactData.c_apellidos,
            contactData.c_email,
            contactData.c_phone,
            contactData.c_address,
            contactData.c_city,
            contactData.c_department,
            contactData.c_nit,
            contactData.c_tipo_identificacion,
            contactData.c_kindofperson,
            contactData.c_full_name,
            contactData.c_fecha_nacimiento,
            contactData.c_prestador_servicios ? 1 : 0,
            contactData.c_latitud,
            contactData.c_longitud,
            now,
            user,
            user,
            user,
            user,
            now
          ]
        );
      }

      return NextResponse.json({ success: true });

    } catch (error) {
      const dbError = error as any;
      console.error('Error en la operación de base de datos:', {
        message: dbError.message,
        stack: dbError.stack,
        code: dbError.code,
        sql: dbError.sql,
        sqlMessage: dbError.sqlMessage,
        sqlState: dbError.sqlState
      });
      
      return NextResponse.json(
        { 
          error: 'Error al guardar en la base de datos',
          details: process.env.NODE_ENV === 'development' ? dbError.message : undefined,
          ...(process.env.NODE_ENV === 'development' && {
            code: dbError.code,
            sql: dbError.sql,
            sqlMessage: dbError.sqlMessage
          })
        },
        { status: 500 }
      );
    } finally {
      if (connection) {
        try {
          await connection.release();
        } catch (releaseError) {
          console.error('Error al liberar la conexión:', releaseError);
        }
      }
    }

  } catch (error) {
    const requestError = error as Error;
    console.error('Error procesando la solicitud:', {
      message: requestError.message,
      stack: requestError.stack,
      name: requestError.name
    });
    
    return NextResponse.json(
      { 
        error: 'Error al procesar la solicitud',
        details: process.env.NODE_ENV === 'development' ? requestError.message : undefined,
        ...(process.env.NODE_ENV === 'development' && {
          stack: requestError.stack
        })
      },
      { status: 500 }
    );
  }
}
