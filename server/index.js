import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import multer from 'multer'
import { parse } from 'csv-parse'
import pkg from 'pg'

const { Pool } = pkg

const app = express()
const port = process.env.PORT || 4000

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
})

app.use(cors())
app.use(express.json())

const upload = multer({ storage: multer.memoryStorage() })

// Ensure table exists
async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sales_invoices (
      id BIGSERIAL PRIMARY KEY,
      invoice_no TEXT NOT NULL,
      invoice_date DATE NOT NULL,
      total_amount NUMERIC(12, 2) NOT NULL,
      category TEXT NOT NULL,
      uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `)
}

app.post('/api/upload-csv', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' })
    }

    await ensureTable()

    const rows = []
    const parser = parse(req.file.buffer, {
      columns: false, // treat each row as a simple array
      from_line: 2, // skip header row
      skip_empty_lines: true,
      trim: true,
      delimiter: [',', ';', '\t'], // tolerate common CSV variants
    })

    for await (const record of parser) {
      // record is now an array: [Invoice No, Invoice Date, Total Amount, Category]
      if (!Array.isArray(record) || record.length < 4) continue

      const [invoiceNo, invoiceDate, totalAmount, category] = record

      if (!invoiceNo || !invoiceDate || !totalAmount || !category) continue

      rows.push({ invoiceNo, invoiceDate, totalAmount, category })
    }

    if (!rows.length) {
      console.warn('upload-csv: parsed 0 valid rows from CSV')
      return res.status(400).json({ error: 'No valid rows in CSV' })
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      // Batch all rows into a single INSERT for much better performance on large CSVs
      const valuePlaceholders = []
      const values = []

      rows.forEach((row, index) => {
        const base = index * 4
        valuePlaceholders.push(
          `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`,
        )
        values.push(row.invoiceNo, row.invoiceDate, row.totalAmount, row.category)
      })

      const insertText = `
        INSERT INTO sales_invoices (invoice_no, invoice_date, total_amount, category)
        VALUES ${valuePlaceholders.join(', ')}`

      await client.query(insertText, values)

      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }

    res.json({
      inserted: rows.length,
      categories: Array.from(new Set(rows.map((r) => r.category))).length,
    })
  } catch (err) {
    console.error('upload-csv error', err)
    res.status(500).json({ error: 'Failed to process CSV' })
  }
})

app.get('/api/export', async (req, res) => {
  try {
    const { category } = req.query
    const params = []
    let whereSql = ''

    if (category && category !== 'All') {
      params.push(category)
      whereSql = `WHERE category = $1`
    }

    const result = await pool.query(
      `SELECT invoice_no, invoice_date, total_amount, category
       FROM sales_invoices
       ${whereSql}
       ORDER BY invoice_date, id`,
      params,
    )

    const header = 'Invoice No,Invoice Date,Total Amount,Category\n'
    const rows = result.rows
      .map((r) => {
        const dateStr =
          r.invoice_date instanceof Date
            ? r.invoice_date.toISOString().slice(0, 10)
            : r.invoice_date
        return `${r.invoice_no},${dateStr},${r.total_amount},${r.category}`
      })
      .join('\n')

    const csv = header + rows + (rows ? '\n' : '')

    res.setHeader('Content-Type', 'text/csv')
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="sales-export.csv"',
    )
    res.send(csv)
  } catch (err) {
    console.error('export error', err)
    res.status(500).json({ error: 'Failed to export data' })
  }
})

app.get('/api/summary', async (req, res) => {
  try {
    const { category, from, to, minAmount, maxAmount } = req.query
    const where = []
    const params = []

    if (category && category !== 'All') {
      params.push(category)
      where.push(`category = $${params.length}`)
    }
    if (from) {
      params.push(from)
      where.push(`invoice_date >= $${params.length}`)
    }
    if (to) {
      params.push(to)
      where.push(`invoice_date <= $${params.length}`)
    }
    if (minAmount) {
      params.push(minAmount)
      where.push(`total_amount >= $${params.length}`)
    }
    if (maxAmount) {
      params.push(maxAmount)
      where.push(`total_amount <= $${params.length}`)
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

    const result = await pool.query(
      `SELECT
         COALESCE(SUM(total_amount), 0) AS total_revenue,
         COUNT(*) AS total_invoices,
         COUNT(DISTINCT category) AS active_categories
       FROM sales_invoices
       ${whereSql}`,
      params,
    )

    res.json(result.rows[0])
  } catch (err) {
    console.error('summary error', err)
    res.status(500).json({ error: 'Failed to load summary' })
  }
})

app.get('/api/category', async (req, res) => {
  try {
    const { from, to, minAmount, maxAmount } = req.query
    const where = []
    const params = []

    if (from) {
      params.push(from)
      where.push(`invoice_date >= $${params.length}`)
    }
    if (to) {
      params.push(to)
      where.push(`invoice_date <= $${params.length}`)
    }
    if (minAmount) {
      params.push(minAmount)
      where.push(`total_amount >= $${params.length}`)
    }
    if (maxAmount) {
      params.push(maxAmount)
      where.push(`total_amount <= $${params.length}`)
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

    const result = await pool.query(
      `SELECT category, COUNT(*) AS count, SUM(total_amount) AS amount
       FROM sales_invoices
       ${whereSql}
       GROUP BY category
       ORDER BY count DESC`,
      params,
    )
    res.json(result.rows)
  } catch (err) {
    console.error('category error', err)
    res.status(500).json({ error: 'Failed to load category data' })
  }
})

app.get('/api/recent-invoices', async (req, res) => {
  try {
    const { category, from, to, minAmount, maxAmount } = req.query
    const where = []
    const params = []

    if (category && category !== 'All') {
      params.push(category)
      where.push(`category = $${params.length}`)
    }
    if (from) {
      params.push(from)
      where.push(`invoice_date >= $${params.length}`)
    }
    if (to) {
      params.push(to)
      where.push(`invoice_date <= $${params.length}`)
    }
    if (minAmount) {
      params.push(minAmount)
      where.push(`total_amount >= $${params.length}`)
    }
    if (maxAmount) {
      params.push(maxAmount)
      where.push(`total_amount <= $${params.length}`)
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

    const result = await pool.query(
      `SELECT invoice_no AS "invoiceNo",
              invoice_date AS "invoiceDate",
              category,
              total_amount AS "amount"
       FROM sales_invoices
       ${whereSql}
       ORDER BY invoice_date DESC, id DESC
       LIMIT 20`,
      params,
    )

    res.json(result.rows)
  } catch (err) {
    console.error('recent-invoices error', err)
    res.status(500).json({ error: 'Failed to load invoices' })
  }
})

app.get('/api/performance', async (req, res) => {
  try {
    const { from, to, minAmount, maxAmount } = req.query
    const where = []
    const params = []

    if (from) {
      params.push(from)
      where.push(`invoice_date >= $${params.length}`)
    }
    if (to) {
      params.push(to)
      where.push(`invoice_date <= $${params.length}`)
    }
    if (minAmount) {
      params.push(minAmount)
      where.push(`total_amount >= $${params.length}`)
    }
    if (maxAmount) {
      params.push(maxAmount)
      where.push(`total_amount <= $${params.length}`)
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

    const result = await pool.query(
      `SELECT
         category,
         DATE_TRUNC('month', invoice_date) AS month,
         SUM(total_amount) AS amount
       FROM sales_invoices
       ${whereSql}
       GROUP BY category, month
       ORDER BY category, month`,
      params,
    )

    res.json(result.rows)
  } catch (err) {
    console.error('performance error', err)
    res.status(500).json({ error: 'Failed to load performance data' })
  }
})

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ status: 'ok' })
  } catch (err) {
    console.error('health error', err)
    res.status(500).json({ status: 'error' })
  }
})

app.listen(port, () => {
  console.log(`API server listening on http://localhost:${port}`)
})
