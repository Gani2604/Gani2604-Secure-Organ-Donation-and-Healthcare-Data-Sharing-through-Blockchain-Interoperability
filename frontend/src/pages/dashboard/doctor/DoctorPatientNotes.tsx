import { useState, useEffect } from 'react'
import { Search, Plus, Edit, Trash2, Save, X, FileText, Calendar } from 'lucide-react'

interface Patient {
  address: string
  name: string
  age: number
  bloodType: string
}

interface Note {
  id: string
  patientAddress: string
  category: 'Consultation' | 'Diagnosis' | 'Follow-up' | 'Treatment Plan' | 'Lab Results' | 'General'
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

export default function DoctorPatientNotes() {
  const [patients, setPatients] = useState<Patient[]>([])
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null)
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Note form states
  const [showNoteForm, setShowNoteForm] = useState(false)
  const [editingNote, setEditingNote] = useState<Note | null>(null)
  const [noteCategory, setNoteCategory] = useState<Note['category']>('General')
  const [noteTitle, setNoteTitle] = useState('')
  const [noteContent, setNoteContent] = useState('')

  useEffect(() => {
    fetchPatients()
  }, [])

  useEffect(() => {
    if (selectedPatient) {
      fetchNotes(selectedPatient.address)
    }
  }, [selectedPatient])

  const fetchPatients = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/doctor/patients`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          setPatients(result.data || []);
        }
      } else {
        // Fallback to empty array
        setPatients([]);
      }
    } catch (error) {
      console.error('Error fetching patients:', error)
      setPatients([]);
    } finally {
      setLoading(false)
    }
  }

  const fetchNotes = async (patientAddress: string) => {
    setLoading(true)
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/notes/patient/${patientAddress}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          setNotes(result.data || []);
        }
      } else {
        setNotes([]);
      }
    } catch (error) {
      console.error('Error fetching notes:', error)
      setNotes([]);
    } finally {
      setLoading(false)
    }
  }

  const filteredPatients = patients.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.address.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const openNoteForm = (note?: Note) => {
    if (note) {
      setEditingNote(note)
      setNoteCategory(note.category)
      setNoteTitle(note.title)
      setNoteContent(note.content)
    } else {
      setEditingNote(null)
      setNoteCategory('General')
      setNoteTitle('')
      setNoteContent('')
    }
    setShowNoteForm(true)
  }

  const closeNoteForm = () => {
    setShowNoteForm(false)
    setEditingNote(null)
    setNoteCategory('General')
    setNoteTitle('')
    setNoteContent('')
  }

  const saveNote = async () => {
    if (!selectedPatient || !noteTitle.trim() || !noteContent.trim()) {
      alert('Please fill in all required fields')
      return
    }

    try {
      const token = localStorage.getItem('token');
      
      if (editingNote) {
        // Update existing note
        const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/notes/${editingNote.id}`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ 
            category: noteCategory, 
            title: noteTitle, 
            content: noteContent 
          })
        });

        if (response.ok) {
          // Refresh notes
          await fetchNotes(selectedPatient.address);
        }
      } else {
        // Create new note
        const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/notes`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ 
            patientAddress: selectedPatient.address, 
            category: noteCategory, 
            title: noteTitle, 
            content: noteContent,
            priority: 'medium'
          })
        });

        if (response.ok) {
          // Refresh notes
          await fetchNotes(selectedPatient.address);
        }
      }

      closeNoteForm()
      alert(editingNote ? 'Note updated successfully' : 'Note added successfully')
    } catch (error) {
      console.error('Error saving note:', error)
      alert('Failed to save note')
    }
  }

  const deleteNote = async (noteId: string) => {
    if (!confirm('Are you sure you want to delete this note?')) return

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/notes/${noteId}`, { 
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok && selectedPatient) {
        // Refresh notes after deletion
        await fetchNotes(selectedPatient.address);
        alert('Note deleted successfully')
      }
    } catch (error) {
      console.error('Error deleting note:', error)
      alert('Failed to delete note')
    }
  }

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Consultation':
        return 'bg-blue-100 text-blue-800'
      case 'Diagnosis':
        return 'bg-red-100 text-red-800'
      case 'Follow-up':
        return 'bg-green-100 text-green-800'
      case 'Treatment Plan':
        return 'bg-purple-100 text-purple-800'
      case 'Lab Results':
        return 'bg-yellow-100 text-yellow-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Patient Notes</h2>
        <p className="text-sm text-gray-600 mt-1">
          Maintain private notes for your patients
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Patient List */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Select Patient</h3>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search patients..."
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="max-h-[600px] overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                </div>
              ) : filteredPatients.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No patients found
                </div>
              ) : (
                <div className="divide-y divide-gray-200">
                  {filteredPatients.map((patient) => (
                    <button
                      key={patient.address}
                      onClick={() => setSelectedPatient(patient)}
                      className={`w-full text-left p-4 hover:bg-gray-50 transition ${
                        selectedPatient?.address === patient.address ? 'bg-blue-50 border-l-4 border-blue-600' : ''
                      }`}
                    >
                      <div className="font-medium text-gray-900">{patient.name}</div>
                      <div className="text-xs text-gray-500 mt-1">
                        {patient.age} years • {patient.bloodType}
                      </div>
                      <div className="text-xs text-gray-400 mt-1 truncate">
                        {patient.address}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Notes Section */}
        <div className="lg:col-span-2">
          {!selectedPatient ? (
            <div className="bg-white rounded-lg shadow p-12 text-center">
              <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Patient Selected</h3>
              <p className="text-gray-600">Select a patient from the list to view or add notes</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Patient Info & Add Note Button */}
              <div className="bg-white rounded-lg shadow p-4 flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">{selectedPatient.name}</h3>
                  <p className="text-sm text-gray-600">
                    {selectedPatient.age} years • Blood Type: {selectedPatient.bloodType}
                  </p>
                </div>
                <button
                  onClick={() => openNoteForm()}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  <Plus className="w-4 h-4" />
                  Add Note
                </button>
              </div>

              {/* Notes List */}
              <div className="space-y-3">
                {loading ? (
                  <div className="bg-white rounded-lg shadow p-8 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  </div>
                ) : notes.length === 0 ? (
                  <div className="bg-white rounded-lg shadow p-8 text-center">
                    <FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                    <p className="text-gray-600">No notes found for this patient</p>
                    <button
                      onClick={() => openNoteForm()}
                      className="mt-4 text-blue-600 hover:text-blue-800 text-sm font-medium"
                    >
                      Add your first note
                    </button>
                  </div>
                ) : (
                  notes.map((note) => (
                    <div key={note.id} className="bg-white rounded-lg shadow p-4">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getCategoryColor(note.category)}`}>
                              {note.category}
                            </span>
                            <span className="text-xs text-gray-500 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(note.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <h4 className="text-lg font-semibold text-gray-900">{note.title}</h4>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => openNoteForm(note)}
                            className="text-blue-600 hover:text-blue-800 p-1"
                            title="Edit note"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteNote(note.id)}
                            className="text-red-600 hover:text-red-800 p-1"
                            title="Delete note"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <p className="text-gray-700 whitespace-pre-wrap">{note.content}</p>
                      {note.updatedAt !== note.createdAt && (
                        <p className="text-xs text-gray-500 mt-3">
                          Last updated: {new Date(note.updatedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Note Form Modal */}
      {showNoteForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full">
            {/* Modal Header */}
            <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center">
              <h3 className="text-xl font-bold text-gray-900">
                {editingNote ? 'Edit Note' : 'Add New Note'}
              </h3>
              <button
                onClick={closeNoteForm}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4">
              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  value={noteCategory}
                  onChange={(e) => setNoteCategory(e.target.value as Note['category'])}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="General">General</option>
                  <option value="Consultation">Consultation</option>
                  <option value="Diagnosis">Diagnosis</option>
                  <option value="Follow-up">Follow-up</option>
                  <option value="Treatment Plan">Treatment Plan</option>
                  <option value="Lab Results">Lab Results</option>
                </select>
              </div>

              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Brief title for the note"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Content */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Content <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Detailed notes about the patient..."
                  rows={8}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-gray-50 border-t border-gray-200 px-6 py-4 flex justify-end gap-3">
              <button
                onClick={closeNoteForm}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={saveNote}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Save className="w-4 h-4" />
                {editingNote ? 'Update Note' : 'Save Note'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
