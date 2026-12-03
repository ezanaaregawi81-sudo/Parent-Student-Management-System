import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookPlus, Pencil, Trash2, UserMinus, UserPlus, Users } from 'lucide-react';
import api, { errorMessage } from '../../api/api';
import Modal from '../../components/Modal';
import { EmptyState, ErrorNotice, LoadingState, SuccessNotice } from '../../components/Notice';
import {
  dangerButton,
  inputClass,
  labelClass,
  primaryButton,
  secondaryButton,
  sectionTitle,
  tableHead,
} from '../../components/ui';

const CourseFormModal = ({ course, teachers, onClose, onSaved }) => {
  const [name, setName] = useState(course?.name || '');
  const [subject, setSubject] = useState(course?.subject || '');
  const [gradeLevel, setGradeLevel] = useState(course?.grade_level || '');
  const [teacherId, setTeacherId] = useState(course?.teacher_id ? String(course.teacher_id) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    const payload = {
      name: name.trim(),
      subject: subject.trim(),
      grade_level: gradeLevel.trim(),
      teacher_id: teacherId ? Number(teacherId) : null,
    };
    try {
      const response = course
        ? await api.put(`/api/admin/courses/${course.id}`, payload)
        : await api.post('/api/admin/courses', payload);
      onSaved(response.data);
    } catch (err) {
      setError(errorMessage(err, 'The course could not be saved.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={course ? `Edit ${course.name}` : 'Add course'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label className={labelClass} htmlFor="course-name">Course name</label>
          <input id="course-name" maxLength={120} placeholder="Algebra II" value={name} onChange={(event) => setName(event.target.value)} className={inputClass()} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass} htmlFor="course-subject">Subject</label>
            <input id="course-subject" maxLength={80} placeholder="Mathematics" value={subject} onChange={(event) => setSubject(event.target.value)} className={inputClass()} />
          </div>
          <div>
            <label className={labelClass} htmlFor="course-grade">Grade level</label>
            <input id="course-grade" maxLength={40} placeholder="10th Grade" value={gradeLevel} onChange={(event) => setGradeLevel(event.target.value)} className={inputClass()} />
          </div>
        </div>
        <p className="text-[11px] text-slate-400 -mt-2">
          Teachers can only submit grades whose subject matches this one.
        </p>
        <div>
          <label className={labelClass} htmlFor="course-teacher">Teacher</label>
          <select id="course-teacher" value={teacherId} onChange={(event) => setTeacherId(event.target.value)} className={inputClass()}>
            <option value="">No teacher assigned</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>{teacher.full_name}</option>
            ))}
          </select>
        </div>
        <ErrorNotice>{error}</ErrorNotice>
        <button type="submit" disabled={saving} className={primaryButton}>
          <BookPlus size={14} />
          <span>{saving ? 'Saving...' : course ? 'Save course' : 'Create course'}</span>
        </button>
      </form>
    </Modal>
  );
};

const EnrollmentModal = ({ course, students, onClose, onCountChange }) => {
  const [enrolled, setEnrolled] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await api.get(`/api/admin/courses/${course.id}/students`);
        if (active) setEnrolled(response.data);
      } catch (err) {
        if (active) setError(errorMessage(err, 'Could not load the class list.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [course.id]);

  const enrolledIds = new Set(enrolled.map((student) => student.student_id));
  const available = students
    .filter((student) => !enrolledIds.has(student.student.student_id))
    .sort((a, b) => {
      const sameGradeA = a.student.grade_level === course.grade_level ? 0 : 1;
      const sameGradeB = b.student.grade_level === course.grade_level ? 0 : 1;
      return sameGradeA - sameGradeB || a.full_name.localeCompare(b.full_name);
    });

  const enroll = async () => {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await api.post(`/api/admin/courses/${course.id}/students`, { student_id: Number(selected) });
      const account = students.find((student) => student.student.student_id === Number(selected));
      const next = [
        ...enrolled,
        { student_id: Number(selected), full_name: account.full_name, grade_level: account.student.grade_level },
      ];
      setEnrolled(next);
      onCountChange(course.id, next.length);
      setSelected('');
    } catch (err) {
      setError(errorMessage(err, 'The student could not be enrolled.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (studentId) => {
    setBusy(true);
    setError('');
    try {
      await api.delete(`/api/admin/courses/${course.id}/students/${studentId}`);
      const next = enrolled.filter((student) => student.student_id !== studentId);
      setEnrolled(next);
      onCountChange(course.id, next.length);
    } catch (err) {
      setError(errorMessage(err, 'The student could not be removed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`${course.name} · class list`} onClose={onClose} width="max-w-lg">
      <div className="flex gap-2">
        <select
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
          aria-label="Student to enroll"
          className={inputClass()}
        >
          <option value="">Add a student...</option>
          {available.map((student) => (
            <option key={student.id} value={student.student.student_id}>
              {student.full_name} ({student.student.grade_level})
            </option>
          ))}
        </select>
        <button type="button" disabled={!selected || busy} onClick={enroll} className={primaryButton}>
          <UserPlus size={14} />
          <span>Enroll</span>
        </button>
      </div>

      <ErrorNotice>{error}</ErrorNotice>

      {loading ? (
        <LoadingState label="Loading class list..." />
      ) : enrolled.length === 0 ? (
        <EmptyState>No students enrolled yet.</EmptyState>
      ) : (
        <ul className="divide-y divide-school-line border border-school-line">
          {enrolled.map((student) => (
            <li key={student.student_id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-school-ink">{student.full_name}</p>
                <p className="text-xs text-school-muted">{student.grade_level}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => remove(student.student_id)}
                className={dangerButton}
                aria-label={`Remove ${student.full_name}`}
              >
                <UserMinus size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
};

const CourseManager = () => {
  const [courses, setCourses] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null);

  const load = useCallback(async () => {
    try {
      const [courseResponse, accountResponse] = await Promise.all([
        api.get('/api/admin/courses'),
        api.get('/api/admin/users'),
      ]);
      setCourses(courseResponse.data);
      setAccounts(accountResponse.data);
      setLoadError('');
    } catch (err) {
      setLoadError(errorMessage(err, 'Could not load courses.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const teachers = useMemo(
    () => accounts.filter((account) => account.role === 'TEACHER' && account.is_active),
    [accounts]
  );
  const students = useMemo(
    () => accounts.filter((account) => account.role === 'STUDENT' && account.is_active && account.student),
    [accounts]
  );

  const saveCourse = (saved) => {
    setCourses((previous) => {
      const exists = previous.some((course) => course.id === saved.id);
      return exists
        ? previous.map((course) => (course.id === saved.id ? saved : course))
        : [...previous, saved];
    });
    setNotice(`Saved ${saved.name}.`);
    setModal(null);
  };

  const deleteCourse = async (course) => {
    if (!window.confirm(`Delete ${course.name}? Its class list will be removed. Report cards are kept.`)) return;
    setActionError('');
    try {
      await api.delete(`/api/admin/courses/${course.id}`);
      setCourses((previous) => previous.filter((entry) => entry.id !== course.id));
      setNotice(`Deleted ${course.name}.`);
    } catch (err) {
      setActionError(errorMessage(err, 'The course could not be deleted.'));
    }
  };

  const updateCount = (courseId, count) =>
    setCourses((previous) =>
      previous.map((course) => (course.id === courseId ? { ...course, student_count: count } : course))
    );

  if (loading) return <LoadingState label="Loading courses..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className={sectionTitle}>Courses</h3>
          <p className="text-xs text-school-muted">
            Teachers see and grade only the students enrolled in their courses
          </p>
        </div>
        <button type="button" onClick={() => setModal({ type: 'course' })} className={primaryButton}>
          <BookPlus size={14} />
          <span>Add course</span>
        </button>
      </div>

      <SuccessNotice>{notice}</SuccessNotice>
      <ErrorNotice>{loadError}</ErrorNotice>
      <ErrorNotice>{actionError}</ErrorNotice>

      {courses.length === 0 ? (
        <EmptyState>No courses yet. Add one, then enroll students in it.</EmptyState>
      ) : (
        <div className="overflow-x-auto border border-school-line">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className={tableHead}>
              <tr>
                <th className="px-4 py-3.5">Course</th>
                <th className="px-4 py-3.5">Grade</th>
                <th className="px-4 py-3.5">Teacher</th>
                <th className="px-4 py-3.5">Students</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-school-line bg-white">
              {courses.map((course) => (
                <tr key={course.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-school-ink">{course.name}</p>
                    <p className="text-xs text-school-muted">{course.subject}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{course.grade_level}</td>
                  <td className="px-4 py-3 text-xs">
                    {course.teacher_name || <span className="text-school-red">Unassigned</span>}
                  </td>
                  <td className="px-4 py-3 text-xs font-bold">{course.student_count}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'enrollment', course })}
                        className={secondaryButton}
                        aria-label={`Manage students in ${course.name}`}
                      >
                        <Users size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'course', course })}
                        className={secondaryButton}
                        aria-label={`Edit ${course.name}`}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCourse(course)}
                        className={dangerButton}
                        aria-label={`Delete ${course.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal?.type === 'course' && (
        <CourseFormModal course={modal.course} teachers={teachers} onClose={() => setModal(null)} onSaved={saveCourse} />
      )}
      {modal?.type === 'enrollment' && (
        <EnrollmentModal
          course={modal.course}
          students={students}
          onClose={() => setModal(null)}
          onCountChange={updateCount}
        />
      )}
    </div>
  );
};

export default CourseManager;
