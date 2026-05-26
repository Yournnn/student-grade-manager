import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-lg p-8 text-center">
          <h1 className="text-xl font-bold text-red-600">页面加载出错</h1>
          <p className="mt-3 text-sm text-slate-600">
            {this.state.error.message}
          </p>
          <button
            type="button"
            className="mt-6 rounded-lg bg-[#1e6fd9] px-4 py-2 text-white"
            onClick={() => {
              localStorage.removeItem('student-grade-manager-data')
              window.location.reload()
            }}
          >
            清空缓存数据并刷新
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
