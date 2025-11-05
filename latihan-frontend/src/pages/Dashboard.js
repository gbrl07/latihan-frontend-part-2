import React, { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Container, Alert } from 'react-bootstrap';
import api from '../api/api';
import { useNavigate } from 'react-router-dom';

function Dashboard() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: '', description: '' });
  const [show, setShow] = useState(false);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const getToken = () => localStorage.getItem('token');

  const fetchData = async () => {
    try {
      const token = getToken();
      if (!token) {
        navigate('/login');
        return;
      }
      const res = await api.get('/items', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems(res.data);
    } catch (err) {
      setError('Gagal mengambil data. Sesi Anda mungkin telah berakhir.');
      if (err.response && err.response.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
      }
      console.error(err);
    }
  };

  const handleSave = async () => {
    try {
      const token = getToken();
      if (editId) {
        await api.put(`/items/${editId}`, form, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } else {
        await api.post('/items', form, {
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      resetFormAndCloseModal();
      fetchData();
    } catch (err) {
      setError('Gagal menyimpan data.');
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    // Ganti window.confirm dengan konfirmasi biasa karena window.confirm tidak berfungsi di semua lingkungan
    const userConfirmed = window.confirm('Apakah Anda yakin ingin menghapus data ini?');
    if (userConfirmed) {
      try {
        const token = getToken();
        await api.delete(`/items/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        fetchData();
      } catch (err) {
        setError('Gagal menghapus data.');
        console.error(err);
      }
    }
  };

  const handleEdit = (item) => {
    // Pastikan 'id' ada di item, jika tidak, gunakan '_id' atau properti unik lainnya
    const itemId = item.id || item._id; 
    setForm({ title: item.title, description: item.description });
    setEditId(itemId);
    setShow(true);
  };

  const resetFormAndCloseModal = () => {
    setForm({ title: '', description: '' });
    setEditId(null);
    setShow(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Container className="py-4">
      {error && <Alert variant="danger" onClose={() => setError('')} dismissible>{error}</Alert>}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h3>Dashboard</h3>
        <div>
          <Button onClick={() => setShow(true)} className="me-2">Tambah Data</Button>
          <Button variant="danger" onClick={handleLogout}>Logout</Button>
        </div>
      </div>

      <Table striped bordered hover responsive>
        <thead>
          <tr>
            <th>#</th>
            <th>Judul</th>
            <th>Deskripsi</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            // Pastikan 'item.id' unik
            <tr key={item.id || item._id || i}>
              <td>{i + 1}</td>
              <td>{item.title}</td>
              <td>{item.description}</td>
              <td>
                <Button
                  size="sm"
                  variant="warning"
                  className="me-2"
                  onClick={() => handleEdit(item)}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  // Pastikan 'item.id' atau properti unik lainnya diteruskan
                  onClick={() => handleDelete(item.id || item._id)} 
                >
                  Hapus
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      {/* Modal untuk Tambah/Edit Data */}
      <Modal show={show} onHide={resetFormAndCloseModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>{editId ? 'Edit Data' : 'Tambah Data'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Judul</Form.Label>
              <Form.Control
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Deskripsi</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={resetFormAndCloseModal}>
            Batal
          </Button>
          <Button variant="primary" onClick={handleSave}>
            Simpan
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
}

export default Dashboard;
