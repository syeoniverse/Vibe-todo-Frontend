import { useEffect, useMemo, useState } from 'react'
import './App.css'

// Backend index.js exposes the router at /todos. Default to relative path so
// Vite dev proxy or same-origin serving works without CORS issues.
const API_BASE = import.meta.env.VITE_API_BASE || '/todos'

const STATUS_OPTIONS = ['pending', 'in-progress', 'done']
const MOOD_OPTIONS = [
  { value: 'happy', label: '행복해요', emoji: '😊' },
  { value: 'excited', label: '신나요', emoji: '🤩' },
  { value: 'calm', label: '차분해요', emoji: '😌' },
  { value: 'tired', label: '피곤해요', emoji: '🥱' },
  { value: 'sad', label: '슬퍼요', emoji: '😢' },
  { value: 'regret', label: '아쉬워요', emoji: '😕' },
]

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

function formatDate(dateString) {
  if (!dateString) return '—'
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return 'Invalid date'
  return date.toLocaleDateString()
}

function App() {
  const [todos, setTodos] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editingDraft, setEditingDraft] = useState(null)
  const [filters, setFilters] = useState({
    status: '',
    day: '',
    mood: '',
  })
  const [form, setForm] = useState({
    content: '',
    day: todayISO(),
    mood: MOOD_OPTIONS[0].value,
  })

  const isEditing = useMemo(() => Boolean(editingId && editingDraft), [editingId, editingDraft])

  useEffect(() => {
    fetchTodos()
  }, [])

  async function fetchTodos(nextFilters = filters) {
    try {
      setLoading(true)
      setError('')
      const query = new URLSearchParams()
      if (nextFilters.status === 'done') query.append('status', 'done')
      if (nextFilters.day) query.append('day', nextFilters.day)
      if (nextFilters.mood) query.append('mood', nextFilters.mood)
      const url = query.toString()
        ? `${API_BASE}?${query.toString()}`
        : API_BASE

      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) {
        throw new Error(`Failed to fetch todos (${res.status})`)
      }
      const data = await res.json()
      const filtered =
        nextFilters.status === 'in-progress'
          ? data.filter((item) => item.status !== 'done')
          : data
      setTodos(filtered)
    } catch (err) {
      setError(err.message || 'Failed to fetch todos')
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    try {
      setError('')
      const payload = {
        content: form.content.trim(),
        status: 'in-progress',
        day: form.day,
        mood: form.mood || MOOD_OPTIONS[0].value,
      }
      if (!payload.content || !payload.day) {
        setError('내용과 날짜는 필수입니다.')
        return
      }
      const res = await fetch(API_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.message || '저장에 실패했습니다.')
      }
      const saved = await res.json()
      setForm({
        content: '',
        day: todayISO(),
        mood: MOOD_OPTIONS[0].value,
      })
      setTodos((prev) => [saved, ...prev])
    } catch (err) {
      setError(err.message || '저장에 실패했습니다.')
    }
  }

  function startInlineEdit(todo) {
    setEditingId(todo._id)
    setEditingDraft({
      content: todo.content || '',
      status: todo.status || 'in-progress',
      day: todo.day ? todo.day.slice(0, 10) : todayISO(),
      mood: todo.mood || MOOD_OPTIONS[0].value,
    })
  }

  function cancelInlineEdit() {
    setEditingId(null)
    setEditingDraft(null)
  }

  async function saveInlineEdit(id) {
    if (!editingDraft) return
    try {
      setError('')
      const payload = {
        content: editingDraft.content.trim(),
        status: editingDraft.status || 'in-progress',
        day: editingDraft.day,
        mood: editingDraft.mood || MOOD_OPTIONS[0].value,
      }
      if (!payload.content || !payload.day) {
        setError('내용과 날짜는 필수입니다.')
        return
      }
      const res = await fetch(`${API_BASE}/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.message || '수정에 실패했습니다.')
      }
      const updated = await res.json()
      setTodos((prev) => prev.map((todo) => (todo._id === id ? updated : todo)))
      cancelInlineEdit()
    } catch (err) {
      setError(err.message || '수정에 실패했습니다.')
    }
  }

  async function removeTodo(id) {
    if (!window.confirm('이 할 일을 삭제할까요?')) return
    try {
      setError('')
      const res = await fetch(`${API_BASE}/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.message || '삭제에 실패했습니다.')
      }
      setTodos((prev) => prev.filter((todo) => todo._id !== id))
      if (editingId === id) {
        cancelInlineEdit()
      }
    } catch (err) {
      setError(err.message || '삭제에 실패했습니다.')
    }
  }

  async function toggleStatus(todo) {
    const nextStatus = todo.status === 'done' ? 'in-progress' : 'done'
    try {
      setError('')
      const res = await fetch(`${API_BASE}/${todo._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.message || '상태 변경에 실패했습니다.')
      }
      const updated = await res.json()
      setTodos((prev) =>
        prev.map((item) => (item._id === todo._id ? updated : item)),
      )
    } catch (err) {
      setError(err.message || '상태 변경에 실패했습니다.')
    }
  }

  function handleFilterChange(field, value) {
    const next = { ...filters, [field]: value }
    setFilters(next)
    fetchTodos(next)
  }

  return (
    <div className="app">
      <header className="app__header">
        <div className="title-group">
          <p className="eyebrow">Vibe Todo</p>
          <h1>오늘의 할 일과 기분</h1>
          <p className="subtitle">할 일 상태와 기분을 함께 기록해보세요</p>
        </div>
        <div className="header-actions">
          <button className="ghost" onClick={fetchTodos} disabled={loading}>
            새로고침
          </button>
        </div>
      </header>

      <section className="panel">
        <div className="panel__header">
          <h2>할 일 추가</h2>
        </div>
        <form className="form" onSubmit={handleSubmit}>
          <label className="field">
            <span>내용</span>
            <input
              type="text"
              placeholder="무엇을 할까요?"
              value={form.content}
              onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
              required
            />
          </label>
          <div className="field-row">
            <label className="field">
              <span>날짜</span>
              <input
                type="date"
                value={form.day}
                onChange={(e) => setForm((prev) => ({ ...prev, day: e.target.value }))}
                required
              />
            </label>
            <label className="field">
              <span>기분</span>
              <select
                value={form.mood}
                onChange={(e) => setForm((prev) => ({ ...prev, mood: e.target.value }))}
              >
                {MOOD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.emoji} {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="actions">
            <button type="submit" className="primary" disabled={loading}>
              추가하기
            </button>
            {error && <span className="error">{error}</span>}
          </div>
        </form>
      </section>

      <section className="panel combined">
        <div className="panel__header combined__header">
          <div>
            <h2>할 일 목록</h2>
            <p className="muted">오늘도 멋진 일들을 해내는 당신! 화이팅❤️‍🔥</p>
          </div>
          <div className="pill">
            <span className="dot online" />
            {loading ? '불러오는 중...' : `${todos.length}개`}
          </div>
        </div>

        <form className="filters filters--inline" onSubmit={(e) => e.preventDefault()}>
          <label className="field">
            <span>상태</span>
            <select
              value={filters.status}
              onChange={(e) => handleFilterChange('status', e.target.value)}
            >
              <option value="">전체</option>
              <option value="in-progress">진행중</option>
              <option value="done">완료</option>
            </select>
          </label>
          <label className="field">
            <span>날짜</span>
            <input
              type="date"
              value={filters.day}
              onChange={(e) => handleFilterChange('day', e.target.value)}
            />
          </label>
          <label className="field">
            <span>기분</span>
            <select
              value={filters.mood}
              onChange={(e) => handleFilterChange('mood', e.target.value)}
            >
              <option value="">전체</option>
              {MOOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.emoji} {option.label}
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button
              type="button"
              className="ghost"
              onClick={() => {
                const next = { status: '', day: '', mood: '' }
                setFilters(next)
                fetchTodos(next)
              }}
              disabled={loading}
            >
              초기화
            </button>
          </div>
        </form>

        <div className="divider" />

        {loading && <p className="muted">불러오는 중...</p>}
        {!loading && todos.length === 0 && (
          <p className="muted">할 일이 없습니다. 새로 추가해 보세요.</p>
        )}
        <ul className="todo-list">
          {todos.map((todo) => {
            const moodInfo = MOOD_OPTIONS.find((m) => m.value === todo.mood)
            const isDone = todo.status === 'done'
            return (
              <li key={todo._id} className="todo">
                <label className="checkbox-wrap">
                  <input
                    type="checkbox"
                    checked={isDone}
                    onChange={() => toggleStatus(todo)}
                    aria-label="완료 토글"
                  />
                </label>
                <div className="todo__body">
                  {editingId === todo._id && editingDraft ? (
                    <div className="inline-edit">
                      <input
                        type="text"
                        value={editingDraft.content}
                        onChange={(e) =>
                          setEditingDraft((prev) => ({ ...prev, content: e.target.value }))
                        }
                      />
                      <div className="inline-row">
                        <input
                          type="date"
                          value={editingDraft.day}
                          onChange={(e) =>
                            setEditingDraft((prev) => ({ ...prev, day: e.target.value }))
                          }
                        />
                        <select
                          value={editingDraft.mood}
                          onChange={(e) =>
                            setEditingDraft((prev) => ({ ...prev, mood: e.target.value }))
                          }
                        >
                          {MOOD_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.emoji} {option.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className="todo__display">
                      <p className={`todo__content ${isDone ? 'done' : ''}`}>{todo.content}</p>
                      <span className="muted">{formatDate(todo.day)}</span>
                      {moodInfo && (
                        <span className="chip mood-chip">
                          {moodInfo.emoji} {moodInfo.label}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="todo__actions">
                  {editingId === todo._id && editingDraft ? (
                    <>
                      <button className="primary small" onClick={() => saveInlineEdit(todo._id)}>
                        저장
                      </button>
                      <button className="ghost small" onClick={cancelInlineEdit}>
                        취소
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="ghost small" onClick={() => startInlineEdit(todo)}>
                        수정
                      </button>
                      <button className="danger small" onClick={() => removeTodo(todo._id)}>
                        삭제
                      </button>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

export default App
