import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, CheckCircle2, XCircle, ArrowRight, ArrowLeft, RotateCcw, Edit2, Save, Image as ImageIcon } from 'lucide-react';
// Dynamically import all answer JSON files
const answerModules = import.meta.glob('./data/answers/*.json', { eager: true });
const answersData = {};

Object.entries(answerModules).forEach(([path, module]) => {
  const match = path.match(/n2_(\d{4})_(\d{2})\.json$/);
  if (match) {
    const [_, year, month] = match;
    const id = `${year}.${String(parseInt(month, 10))}`;
    answersData[id] = module.default || module;
  }
});

// Dynamically import all JSON files in src/data/exams
const examModules = import.meta.glob('./data/exams/*.json', { eager: true });

const examDataMap = {};
const examLabelMap = {};
const examOptions = [];

Object.entries(examModules).forEach(([path, module]) => {
  // Extract ID from filename, e.g., 'n2_2010_07.json' -> '2010.7'
  const match = path.match(/n2_(\d{4})_(\d{2})\.json$/);
  if (match) {
    const [_, year, month] = match;
    const formattedMonth = String(parseInt(month, 10));
    const id = `${year}.${formattedMonth}`;
    
    examDataMap[id] = module.default || module;
    examLabelMap[id] = `${year} ${month === '07' ? 'July' : 'December'} N2`;
    examOptions.push(id);
  }
});

examOptions.sort((a, b) => b.localeCompare(a));


const getAnswerForQuestion = (examId, questionId) => {
  const sectionAnswers = answersData[examId]?.sections || [];

  for (const section of sectionAnswers) {
    const answer = section.questions.find(item => item.id === questionId);
    if (answer) return answer;
  }

  return null;
};

const App = () => {
  const [currentExam, setCurrentExam] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [examProgress, setExamProgress] = useState({});
  const [showFeedback, setShowFeedback] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editableQuestions, setEditableQuestions] = useState([]);
  const [showImage, setShowImage] = useState(false);

  useEffect(() => {
    if (currentExam && examDataMap[currentExam]) {
      setEditableQuestions(examDataMap[currentExam]);
    }
  }, [currentExam]);

  const userAnswers = currentExam ? (examProgress[currentExam]?.answers || {}) : {};
  // Combine manual transcription with Answer key
  const questions = editableQuestions.map(q => {
    const answerData = getAnswerForQuestion(currentExam, q.id);

    return {
      ...q,
      answer: answerData?.answer ?? null,
      page: answerData?.page ?? q.page ?? 1
    };
  });
  
  const currentQuestion = questions[currentQuestionIndex];
  const selectedAnswer = currentQuestion ? (userAnswers[currentQuestion.id] ?? null) : null;
  const feedbackVisible = showFeedback || selectedAnswer !== null;

  const getExamStats = (examId) => {
    const answers = examProgress[examId]?.answers || {};
    const examQuestions = examDataMap[examId] || [];
    const answeredCount = Object.keys(answers).length;
    const scoredQuestions = examQuestions
      .map(question => ({ ...question, answer: getAnswerForQuestion(examId, question.id)?.answer ?? null }))
      .filter(question => question.answer !== null && answers[question.id] !== undefined);
    const score = scoredQuestions.filter(question => answers[question.id] === question.answer).length;

    return {
      answeredCount,
      score,
      totalCount: examQuestions.length
    };
  };

  const handleSelectExam = (examId) => {
    const answers = examProgress[examId]?.answers || {};
    const firstUnansweredIndex = (examDataMap[examId] || []).findIndex(question => answers[question.id] === undefined);

    setCurrentExam(examId);
    setCurrentQuestionIndex(firstUnansweredIndex === -1 ? 0 : firstUnansweredIndex);
    setShowFeedback(false);
    setIsFinished(false);
    setIsEditing(false);
    setShowImage(false);
  };

  const handleResetExamProgress = (examId, event) => {
    event.stopPropagation();
    setExamProgress(progress => {
      const next = { ...progress };
      delete next[examId];
      return next;
    });
  };

  const handleSelectAnswer = (option) => {
    if (selectedAnswer !== null || !currentQuestion || !currentExam) return;
    setExamProgress(progress => ({
      ...progress,
      [currentExam]: {
        ...progress[currentExam],
        answers: {
          ...(progress[currentExam]?.answers || {}),
          [currentQuestion.id]: option
        }
      }
    }));
    setShowFeedback(true);
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setShowFeedback(false);
      setShowImage(false);
    } else {
      setIsFinished(true);
    }
  };

  useEffect(() => {
    if (!currentExam || isFinished || isEditing) return;

    const handleKeyDown = (event) => {
      const target = event.target;
      const isTyping = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable;
      if (isTyping || event.altKey || event.ctrlKey || event.metaKey) return;

      if (['1', '2', '3', '4'].includes(event.key)) {
        event.preventDefault();
        handleSelectAnswer(Number(event.key));
        return;
      }

      if (event.code === 'Space' && feedbackVisible) {
        event.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentExam, isFinished, isEditing, feedbackVisible, selectedAnswer, currentQuestionIndex, currentQuestion]);

  const handleUpdateText = (newText) => {
    const updated = [...editableQuestions];
    updated[currentQuestionIndex].text = newText;
    setEditableQuestions(updated);
  };

  const handleUpdateOption = (idx, newText) => {
    const updated = [...editableQuestions];
    updated[currentQuestionIndex].options[idx] = newText;
    setEditableQuestions(updated);
  };

  // Group questions by section for the sidebar
  const groupedQuestions = questions.reduce((acc, q, idx) => {
    if (!acc[q.section]) acc[q.section] = [];
    acc[q.section].push({ ...q, index: idx });
    return acc;
  }, {});

  if (!currentExam) {
    return (
      <div className="dashboard container animate-fade-in" style={{ padding: '4rem 2rem', maxWidth: '1000px', margin: '0 auto' }}>
        <h1 style={{ fontSize: '3rem', marginBottom: '2rem', textAlign: 'center' }}>JLPT Practice Hub</h1>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '2rem' }}>
          {examOptions.map(examId => {
            const stats = getExamStats(examId);
            const hasProgress = stats.answeredCount > 0;

            return (
              <motion.div 
                key={examId}
                whileHover={{ scale: 1.02 }}
                onClick={() => handleSelectExam(examId)}
                className="glass"
                style={{ padding: '2rem', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '1rem' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ background: 'var(--accent)', padding: '0.75rem', borderRadius: '0.75rem' }}>
                    <BookOpen size={24} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.25rem' }}>{examLabelMap[examId]}</h3>
                    <p style={{ color: 'var(--text-secondary)' }}>{stats.totalCount} Questions Ready</p>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div style={{ background: 'var(--bg-secondary)', borderRadius: '0.5rem', padding: '0.75rem' }}>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Progress</div>
                    <div style={{ fontWeight: 700 }}>{stats.answeredCount} / {stats.totalCount}</div>
                  </div>
                  <div style={{ background: 'var(--bg-secondary)', borderRadius: '0.5rem', padding: '0.75rem' }}>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Score</div>
                    <div style={{ fontWeight: 700 }}>{stats.score} / {stats.answeredCount || 0}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', marginTop: 'auto' }}>
                  <button className="btn-primary" style={{ flex: 1 }}>{hasProgress ? 'Continue' : 'Start Practice'}</button>
                  <button
                    className="btn-outline"
                    onClick={(event) => handleResetExamProgress(examId, event)}
                    disabled={!hasProgress}
                    title="Reset progress"
                    style={{ padding: '0.75rem', opacity: hasProgress ? 1 : 0.4 }}
                  >
                    <RotateCcw size={18} />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    );
  }

  if (isFinished) {
    const scoredQuestions = questions.filter(q => q.answer !== null);
    const score = scoredQuestions.filter(q => userAnswers[q.id] === q.answer).length;
    return (
      <div className="container animate-fade-in" style={{ padding: '4rem 2rem', maxWidth: '600px', margin: '0 auto', textAlign: 'center' }}>
        <h2 style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>Practice Complete!</h2>
        <div className="glass" style={{ padding: '3rem', marginBottom: '2rem' }}>
          <div style={{ fontSize: '4rem', fontWeight: 'bold', color: 'var(--accent)' }}>{score} / {scoredQuestions.length}</div>
          <p style={{ color: 'var(--text-secondary)', marginTop: '1rem' }}>Correct answers out of available keys.</p>
        </div>
        <button className="btn-primary" onClick={() => { setCurrentExam(null); setIsFinished(false); }}>Back to Dashboard</button>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="container" style={{ padding: '4rem 2rem', textAlign: 'center' }}>
        <p>Loading questions...</p>
      </div>
    );
  }

  return (
    <div className="quiz-container" style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Sidebar */}
      <div className="glass" style={{ width: '350px', borderRight: '1px solid var(--glass-border)', padding: '1.5rem', overflowY: 'auto', borderRadius: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
          <button className="btn-outline" style={{ padding: '0.5rem' }} onClick={() => setCurrentExam(null)}><ArrowLeft size={18}/></button>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{examLabelMap[currentExam] || currentExam}</h2>
        </div>
        
        {Object.entries(groupedQuestions).map(([section, qs]) => (
          <div key={section} style={{ marginBottom: '2rem' }}>
            <h3 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {section.split('：')[0]}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.5rem' }}>
              {qs.map((q) => (
                <div 
                  key={q.id}
                  onClick={() => { setCurrentQuestionIndex(q.index); setShowFeedback(false); setShowImage(false); }}
                  style={{
                    aspectRatio: '1',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '0.5rem',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    background: q.index === currentQuestionIndex ? 'var(--accent)' : (userAnswers[q.id] !== undefined ? 'var(--bg-secondary)' : 'transparent'),
                    border: '1px solid var(--glass-border)',
                    color: q.index === currentQuestionIndex ? 'white' : 'var(--text-primary)'
                  }}
                >
                  {q.id}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Main View */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)', position: 'relative' }}>
        <div style={{ flex: 1, padding: '3rem 4rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ width: '100%', maxWidth: '900px' }}>
            
            {/* Question Direction */}
            <div className="glass" style={{ padding: '1.5rem 2rem', marginBottom: '3rem', borderLeft: '4px solid var(--accent)', background: 'rgba(79, 172, 254, 0.05)' }}>
              <p style={{ fontSize: '1rem', color: 'var(--text-secondary)', lineHeight: '1.6' }}>{currentQuestion.section}</p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginBottom: '1rem' }}>
               <button className="btn-outline" onClick={() => setShowImage(!showImage)}><ImageIcon size={18}/></button>
               <button className="btn-outline" onClick={() => setIsEditing(!isEditing)}>{isEditing ? <Save size={18}/> : <Edit2 size={18}/>}</button>
            </div>

            {showImage ? (
               <motion.img 
                 initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                 src={`/assets/exams/N2/${currentExam}/page_${currentQuestion.page}.png`} 
                 style={{ width: '100%', borderRadius: '1rem', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}
               />
            ) : (
              <div className="animate-fade-in" style={{ width: '100%' }}>
                {currentQuestion.passage && (
                  <div 
                    className="reading-passage" 
                    style={{ marginBottom: '3rem' }}
                    dangerouslySetInnerHTML={{ __html: currentQuestion.passage }}
                  />
                )}
                
                {isEditing ? (
                  <textarea 
                    value={currentQuestion.text}
                    onChange={(e) => handleUpdateText(e.target.value)}
                    style={{ width: '100%', background: 'var(--bg-secondary)', color: 'white', border: '1px solid var(--accent)', borderRadius: '0.5rem', padding: '1rem', fontSize: '1.5rem', minHeight: '150px' }}
                  />
                ) : (
                  <h2 
                    className={currentQuestion.text.length > 100 ? "reading-passage" : "question-text"}
                    dangerouslySetInnerHTML={{ __html: currentQuestion.text }}
                  />
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  {currentQuestion.options.map((opt, idx) => (
                    <motion.button
                      key={idx}
                      whileHover={{ scale: 1.02 }}
                      onClick={() => handleSelectAnswer(idx + 1)}
                      style={{
                        padding: '1.5rem',
                        fontSize: '1.2rem',
                        textAlign: 'left',
                        background: feedbackVisible && currentQuestion.answer === (idx + 1) ? 'var(--success)' : 
                                    feedbackVisible && selectedAnswer === (idx + 1) && currentQuestion.answer !== (idx + 1) ? 'var(--error)' : 
                                    selectedAnswer === (idx + 1) ? 'var(--accent)' : 'var(--glass)',
                        border: '1px solid var(--glass-border)',
                        color: 'white',
                        borderRadius: '1rem'
                      }}
                    >
                      {isEditing ? (
                        <input 
                          value={opt}
                          onChange={(e) => handleUpdateOption(idx, e.target.value)}
                          style={{ background: 'transparent', color: 'white', border: 'none', width: '100%' }}
                        />
                      ) : (
                        <span><span style={{ opacity: 0.5, marginRight: '1rem' }}>{idx + 1}.</span> {opt}</span>
                      )}
                    </motion.button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="glass" style={{ margin: '0 2rem 2rem', padding: '1.5rem 3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: '1.5rem' }}>
          <div>
            {feedbackVisible && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                {selectedAnswer === currentQuestion.answer ? 
                  <><CheckCircle2 color="var(--success)"/> <span style={{ color: 'var(--success)', fontWeight: 'bold' }}>Correct!</span></> : 
                  <><XCircle color="var(--error)"/> <span style={{ color: 'var(--error)', fontWeight: 'bold' }}>{currentQuestion.answer ? `Incorrect. Answer is ${currentQuestion.answer}` : "Check page 18 for answer"}</span></>
                }
              </div>
            )}
          </div>
          <button className="btn-primary" onClick={handleNext} disabled={!feedbackVisible && !isEditing}>
            Next <ArrowRight size={18} style={{ marginLeft: '8px' }}/>
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;
