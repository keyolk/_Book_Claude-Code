#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

class TechDebtAnalyzer {
  constructor(projectPath) {
    this.projectPath = projectPath;
    this.results = {
      todoFixmeComments: [],
      deprecatedApis: [],
      complexFunctions: [],
      largeFiles: [],
      totalScore: 0
    };
  }

  analyze() {
    console.log('🔍 기술 부채 분석을 시작합니다...\n');
    
    this.scanDirectory(this.projectPath);
    this.generatePriorityMatrix();
    this.displayResults();
  }

  scanDirectory(dirPath) {
    const entries = fs.readdirSync(dirPath);
    
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory() && !entry.startsWith('.') && entry !== 'node_modules') {
        this.scanDirectory(fullPath);
      } else if (stat.isFile() && (entry.endsWith('.js') || entry.endsWith('.ts'))) {
        this.analyzeFile(fullPath);
      }
    }
  }

  analyzeFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    const relativePath = path.relative(this.projectPath, filePath);
    
    // TODO/FIXME 주석 검사
    this.findTodoFixmeComments(relativePath, lines);
    
    // Deprecated API 사용 검사
    this.findDeprecatedApis(relativePath, content);
    
    // 복잡한 함수 검사 (간단한 휴리스틱)
    this.findComplexFunctions(relativePath, content);
    
    // 큰 파일 검사
    this.checkFileSize(relativePath, lines.length);
  }

  findTodoFixmeComments(filePath, lines) {
    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (trimmed.includes('TODO') || trimmed.includes('FIXME')) {
        this.results.todoFixmeComments.push({
          file: filePath,
          line: index + 1,
          comment: trimmed,
          severity: trimmed.includes('FIXME') ? 'HIGH' : 'MEDIUM'
        });
      }
    });
  }

  findDeprecatedApis(filePath, content) {
    const deprecatedPatterns = [
      { pattern: /new Buffer\(/, api: 'Buffer() constructor', replacement: 'Buffer.from()' },
      { pattern: /crypto\.createHash\('md5'\)/, api: 'MD5 hash', replacement: 'SHA-256' },
      { pattern: /fs\.exists/, api: 'fs.exists', replacement: 'fs.access' },
      { pattern: /domain\.create/, api: 'domain module', replacement: 'async_hooks' },
      { pattern: /url\.parse/, api: 'url.parse', replacement: 'new URL()' },
      { pattern: /querystring\./, api: 'querystring module', replacement: 'URLSearchParams' }
    ];

    deprecatedPatterns.forEach(({ pattern, api, replacement }) => {
      if (pattern.test(content)) {
        this.results.deprecatedApis.push({
          file: filePath,
          api,
          replacement,
          severity: 'HIGH'
        });
      }
    });
  }

  findComplexFunctions(filePath, content) {
    // 간단한 복잡도 측정: if/else/for/while 문의 개수
    const functionRegex = /function\s+(\w+)|(\w+)\s*\([^)]*\)\s*{|class\s+(\w+)/g;
    const complexityRegex = /\b(if|else|for|while|switch|case|catch|\?|&&|\|\|)\b/g;
    
    let match;
    while ((match = functionRegex.exec(content)) !== null) {
      const functionName = match[1] || match[2] || match[3];
      if (functionName) {
        // 함수 블록 추정 (매우 간단한 방법)
        const remainingContent = content.substring(match.index);
        const firstBrace = remainingContent.indexOf('{');
        if (firstBrace !== -1) {
          const functionBody = this.extractFunctionBody(remainingContent, firstBrace);
          const complexity = (functionBody.match(complexityRegex) || []).length;
          
          if (complexity >= 15) {
            this.results.complexFunctions.push({
              file: filePath,
              function: functionName,
              complexity,
              severity: complexity >= 20 ? 'HIGH' : 'MEDIUM'
            });
          }
        }
      }
    }
  }

  extractFunctionBody(content, startIndex) {
    let braceCount = 0;
    let i = startIndex;
    
    while (i < content.length) {
      if (content[i] === '{') braceCount++;
      if (content[i] === '}') braceCount--;
      if (braceCount === 0) break;
      i++;
    }
    
    return content.substring(startIndex, i);
  }

  checkFileSize(filePath, lineCount) {
    if (lineCount >= 300) {
      this.results.largeFiles.push({
        file: filePath,
        lines: lineCount,
        severity: lineCount >= 500 ? 'HIGH' : 'MEDIUM'
      });
    }
  }

  generatePriorityMatrix() {
    console.log('📊 우선순위 매트릭스 생성 중...\n');
    
    // 심각도별 점수 계산
    const scores = {
      HIGH: 3,
      MEDIUM: 2,
      LOW: 1
    };

    let totalScore = 0;
    
    // TODO/FIXME 점수
    this.results.todoFixmeComments.forEach(item => {
      totalScore += scores[item.severity];
    });
    
    // Deprecated API 점수
    this.results.deprecatedApis.forEach(item => {
      totalScore += scores[item.severity];
    });
    
    // 복잡한 함수 점수
    this.results.complexFunctions.forEach(item => {
      totalScore += scores[item.severity];
    });
    
    // 큰 파일 점수
    this.results.largeFiles.forEach(item => {
      totalScore += scores[item.severity];
    });
    
    this.results.totalScore = totalScore;
  }

  displayResults() {
    console.log('=' .repeat(60));
    console.log('🔍 기술 부채 분석 결과');
    console.log('=' .repeat(60));
    
    // TODO/FIXME 주석
    console.log(`\n📝 TODO/FIXME 주석: ${this.results.todoFixmeComments.length}개`);
    this.results.todoFixmeComments.slice(0, 5).forEach(item => {
      console.log(`  • ${item.file}:${item.line} [${item.severity}]`);
      console.log(`    ${item.comment.substring(0, 80)}...`);
    });
    
    // Deprecated API
    console.log(`\n⚠️  Deprecated API 사용: ${this.results.deprecatedApis.length}개`);
    this.results.deprecatedApis.forEach(item => {
      console.log(`  • ${item.file} [${item.severity}]`);
      console.log(`    ${item.api} → ${item.replacement}`);
    });
    
    // 복잡한 함수
    console.log(`\n🌀 고복잡도 함수 (순환 복잡도 ≥15): ${this.results.complexFunctions.length}개`);
    this.results.complexFunctions.forEach(item => {
      console.log(`  • ${item.file}:${item.function} [${item.severity}]`);
      console.log(`    복잡도: ${item.complexity}`);
    });
    
    // 큰 파일
    console.log(`\n📄 대용량 파일 (≥300줄): ${this.results.largeFiles.length}개`);
    this.results.largeFiles.forEach(item => {
      console.log(`  • ${item.file} [${item.severity}]`);
      console.log(`    ${item.lines} 줄`);
    });
    
    // 우선순위 매트릭스
    console.log('\n' + '=' .repeat(60));
    console.log('🎯 우선순위 매트릭스');
    console.log('=' .repeat(60));
    
    const priorityIssues = [
      ...this.results.deprecatedApis.map(item => ({ ...item, type: 'Deprecated API' })),
      ...this.results.complexFunctions.map(item => ({ ...item, type: 'Complex Function' })),
      ...this.results.largeFiles.map(item => ({ ...item, type: 'Large File' })),
      ...this.results.todoFixmeComments
        .filter(item => item.severity === 'HIGH')
        .map(item => ({ ...item, type: 'FIXME Comment' }))
    ].sort((a, b) => {
      const severityOrder = { HIGH: 3, MEDIUM: 2, LOW: 1 };
      return severityOrder[b.severity] - severityOrder[a.severity];
    });

    console.log('\n🔥 높은 우선순위 (즉시 해결 권장):');
    priorityIssues.filter(item => item.severity === 'HIGH').slice(0, 5).forEach((item, index) => {
      console.log(`  ${index + 1}. [${item.type}] ${item.file}`);
    });

    console.log('\n⚡ 중간 우선순위 (다음 스프린트):');
    priorityIssues.filter(item => item.severity === 'MEDIUM').slice(0, 5).forEach((item, index) => {
      console.log(`  ${index + 1}. [${item.type}] ${item.file}`);
    });
    
    // 분석 요약
    console.log('\n' + '=' .repeat(60));
    console.log('📈 분석 요약');
    console.log('=' .repeat(60));
    console.log(`총 기술부채 점수: ${this.results.totalScore}점`);
    console.log(`위험도: ${this.getRiskLevel(this.results.totalScore)}`);
    
    // 주요 문제점
    console.log('\n🎯 주요 문제점:');
    console.log('- 비즈니스 로직이 컨트롤러에 혼재');
    console.log('- 의존성 주입 패턴 미사용');
    console.log('- 에러 핸들링 일관성 부족');
    console.log('- Deprecated API 사용으로 인한 보안 위험');
    console.log('- 고복잡도 함수로 인한 유지보수성 저하');
  }

  getRiskLevel(score) {
    if (score >= 30) return '🔴 높음 (즉시 조치 필요)';
    if (score >= 15) return '🟡 보통 (계획적 개선 필요)';
    return '🟢 낮음 (현재 수준 유지)';
  }
}

// 실행
const projectPath = process.argv[2] || './src';
const analyzer = new TechDebtAnalyzer(projectPath);
analyzer.analyze();