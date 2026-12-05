import { Component, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';

import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import {
  PageService,
  PageSlugAlreadyExistsError,
} from '../../../core/services/page.service';
import { Page } from '../../../core/models/page.model';
import { FormSection } from '../../../core/models/form-fields';
import {
  email,
  instagram,
  linkedInUrl,
  phone,
  requiredTrimmed,
  slug,
} from '../../../core/validators/page-form.validators';

@Component({
  selector: 'app-page-form',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './page-form.component.html',
  styleUrl: './page-form.component.scss',
})
export class PageFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private authService = inject(AuthService);
  private pageService = inject(PageService);

  pageId: string | null = null;
  loading = false;
  isEditing = false;

  serviceInput = '';

  services: string[] = [];

  image = '';
  imageError = '';
  imageProcessing = false;

  // A imagem é salva como data URL no próprio documento do Firestore
  // (limite de 1 MiB por documento), então é redimensionada e comprimida.
  private readonly imageMaxSize = 400;
  private readonly imageQuality = 0.85;
  private readonly imageMaxBytes = 300 * 1024;
  private readonly imageMaxInputBytes = 10 * 1024 * 1024;

  sections: FormSection[] = [
    {
      title: 'Foto de perfil',
      type: 'image',
      description: 'Formatos aceitos: JPG, PNG ou WEBP (até 10 MB).',
    },
    {
      title: 'Informações principais',
      type: 'fields',
      fields: [
        {
          key: 'name',
          label: 'Nome',
          placeholder: 'ex: Fulane da Silva Sauro',
          type: 'text',
        },
        {
          key: 'url',
          label: 'URL',
          placeholder: 'ex: fulane-silva-sauro',
          type: 'text',
        },
        {
          key: 'profession',
          label: 'Profissão',
          placeholder: 'ex: Dentista',
          type: 'text',
        },
      ],
    },
    {
      title: 'Conteúdo',
      type: 'fields',
      fields: [
        {
          key: 'title',
          label: 'Título',
          show: 'showTitle',
          showLabel: 'Mostrar Título',
          placeholder: 'ex: Atendimento humanizado',
          multiline: true,
        },
        {
          key: 'subtitle',
          label: 'Subtítulo',
          show: 'showSubtitle',
          showLabel: 'Mostrar Subtítulo',
          placeholder:
            'ex: Oferecemos diversos serviços de forma profissional e com preços que cabem no seu bolso.',
          multiline: true,
        },
        {
          key: 'description',
          label: 'Descrição',
          show: 'showDescription',
          showLabel: 'Mostrar Descrição',
          placeholder: 'Aqui vai o resumo do perfil profissional...',
          multiline: true,
          fullWidth: true,
        },
      ],
    },
    {
      title: 'Contato e redes sociais',
      type: 'fields',
      fields: [
        {
          key: 'linkedIn',
          label: 'LinkedIn URL',
          show: 'showLinkedIn',
          showLabel: 'Mostrar LinkedIn',
          placeholder: 'ex: https://www.linkedin.com/in/fulane-silva-sauro/',
          type: 'text',
        },
        {
          key: 'instagram',
          label: 'Instagram',
          show: 'showInstagram',
          showLabel: 'Mostrar Instagram',
          placeholder: 'ex: @fulane.silva.sauro',
          type: 'text',
        },
        {
          key: 'whatsApp',
          label: 'WhatsApp',
          show: 'showWhatsApp',
          showLabel: 'Mostrar WhatsApp',
          placeholder: 'ex: +55 (11) 91234-5678',
          type: 'text',
        },
        {
          key: 'businessPhone',
          label: 'Telefone Comercial',
          show: 'showBusinessPhone',
          showLabel: 'Mostrar Telefone Comercial',
          placeholder: 'ex: +55 (11) 1234-5678',
          type: 'text',
        },
        {
          key: 'email',
          label: 'E-mail',
          show: 'showEmail',
          showLabel: 'Mostrar E-mail',
          placeholder: 'ex: fulane-silva-sauro@gmail.com',
          type: 'email',
        },
        {
          key: 'address',
          label: 'Endereço',
          show: 'showAddress',
          showLabel: 'Mostrar Endereço',
          placeholder: 'ex: Avenida Paulista, 1234, São Paulo - SP, Brasil',
          type: 'text',
        },
      ],
    },
    {
      title: 'Serviços',
      type: 'services',
    },
    {
      title: 'Personalização de cores',
      type: 'colors',
      description: 'Deixe os campos vazios para utilizar as cores padrão.',
      fields: [
        {
          key: 'screenBackgroundColor',
          label: 'Fundo da página',
          placeholder: '#FFF4E8',
        },
        {
          key: 'cardBackgroundColor',
          label: 'Fundo do cartão',
          placeholder: '#FFFFFF',
        },
        {
          key: 'cardBorderColor',
          label: 'Borda do cartão',
          placeholder: '#F2C9A5',
        },
        {
          key: 'cardInnerBackgroundColor',
          label: 'Fundo interna do cartão',
          placeholder: '#ffffff',
        },
        {
          key: 'cardInnerBorderColor',
          label: 'Borda interna do cartão',
          placeholder: '#F2C9A5',
        },
        {
          key: 'nameColor',
          label: 'Nome',
          placeholder: '#B6531D',
        },
        {
          key: 'labelColor',
          label: 'Rótulos dos campos',
          placeholder: '#A66A43',
        },
        {
          key: 'valueColor',
          label: 'Valores dos campos',
          placeholder: '#49372D',
        },
      ],
    },
  ];

  hexaValidationPattern = Validators.pattern(
    /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/,
  );

  form = this.fb.nonNullable.group({
    name: ['', [requiredTrimmed, Validators.maxLength(100)]],
    url: ['', [requiredTrimmed, slug, Validators.maxLength(60)]],
    profession: ['', [requiredTrimmed, Validators.maxLength(100)]],

    showDescription: [false],
    description: [''],

    showTitle: [false],
    title: [''],

    showSubtitle: [false],
    subtitle: [''],

    showLinkedIn: [false],
    linkedIn: [''],

    showInstagram: [false],
    instagram: [''],

    showWhatsApp: [false],
    whatsApp: [''],

    showBusinessPhone: [false],
    businessPhone: [''],

    showEmail: [false],
    email: [''],

    showAddress: [false],
    address: [''],

    colors: this.fb.nonNullable.group({
      screenBackgroundColor: ['', this.hexaValidationPattern],
      cardBackgroundColor: ['', this.hexaValidationPattern],
      cardBorderColor: ['', this.hexaValidationPattern],
      cardInnerBackgroundColor: ['', this.hexaValidationPattern],
      cardInnerBorderColor: ['', this.hexaValidationPattern],
      nameColor: ['', this.hexaValidationPattern],
      labelColor: ['', this.hexaValidationPattern],
      valueColor: ['', this.hexaValidationPattern],
    }),
  });

  // Validações aplicadas apenas quando o campo está marcado para ser exibido,
  // para que um campo oculto não bloqueie o salvamento.
  private readonly optionalFieldValidators: Record<
    string,
    { show: string; validators: ValidatorFn[] }
  > = {
    title: { show: 'showTitle', validators: [Validators.maxLength(150)] },
    subtitle: { show: 'showSubtitle', validators: [Validators.maxLength(300)] },
    description: {
      show: 'showDescription',
      validators: [Validators.maxLength(2000)],
    },
    linkedIn: { show: 'showLinkedIn', validators: [linkedInUrl] },
    instagram: { show: 'showInstagram', validators: [instagram] },
    whatsApp: { show: 'showWhatsApp', validators: [phone] },
    businessPhone: { show: 'showBusinessPhone', validators: [phone] },
    email: { show: 'showEmail', validators: [email] },
    address: { show: 'showAddress', validators: [Validators.maxLength(200)] },
  };

  private readonly patternErrorMessages: Record<string, string> = {
    slug: 'Use apenas letras minúsculas, números e hífens. Ex.: fulane-silva',
    email: 'Informe um e-mail válido.',
    linkedIn:
      'Informe a URL completa do LinkedIn. Ex.: https://www.linkedin.com/in/fulane/',
    instagram: 'Informe um usuário válido. Ex.: @fulane.silva',
    phone: 'Informe um telefone válido com DDD.',
  };

  constructor() {
    for (const [key, { show, validators }] of Object.entries(
      this.optionalFieldValidators,
    )) {
      const control = this.form.get(key);
      const showControl = this.form.get(show);

      if (!control || !showControl) {
        continue;
      }

      const sync = (visible: boolean) => {
        control.setValidators(
          visible ? [requiredTrimmed, ...validators] : null,
        );
        control.updateValueAndValidity();
      };

      sync(showControl.value === true);

      showControl.valueChanges
        .pipe(takeUntilDestroyed())
        .subscribe((visible) => sync(visible === true));
    }
  }

  getErrorMessage(controlName: string): string | null {
    const control = this.form.get(controlName);

    if (!control || !control.touched || !control.errors) {
      return null;
    }

    const errors = control.errors;

    if (errors['required']) {
      return 'Este campo é obrigatório.';
    }

    if (errors['maxlength']) {
      return `Máximo de ${errors['maxlength'].requiredLength} caracteres.`;
    }

    const patternError = Object.keys(errors).find(
      (key) => this.patternErrorMessages[key],
    );

    return patternError ? this.patternErrorMessages[patternError] : null;
  }

  isFieldVisible(control: string): boolean {
    return this.form.get(control)?.value === true;
  }

  errorMessage = '';
  msgNotFound = 'Não encontrado ou sem permissão.';

  async ngOnInit(): Promise<void> {
    this.pageId = this.route.snapshot.paramMap.get('id');
    this.isEditing = !!this.pageId;

    if (this.pageId) {
      await this.loadPage(this.pageId);
    }
  }

  async loadPage(id: string): Promise<void> {
    const user = this.authService.getCurrentUser();

    if (!user) {
      await this.router.navigate(['/login']);
      return;
    }

    this.loading = true;

    try {
      const page = await this.pageService.getById(id, user.uid);

      if (!page) {
        window.alert('Conteúdo não encontrado.');
        await this.router.navigate(['/main']);
        return;
      }

      this.form.patchValue({
        name: page.name,
        url: page.url,
        profession: page.profession,

        showDescription: page.showDescription,
        description: page.description,

        showTitle: page.showTitle,
        title: page.title,

        showSubtitle: page.showSubtitle,
        subtitle: page.subtitle,

        showLinkedIn: page.showLinkedIn,
        linkedIn: page.linkedIn,

        showInstagram: page.showInstagram,
        instagram: page.instagram,

        showWhatsApp: page.showWhatsApp,
        whatsApp: page.whatsApp,

        showBusinessPhone: page.showBusinessPhone,
        businessPhone: page.businessPhone,

        showEmail: page.showEmail,
        email: page.email,

        showAddress: page.showAddress,
        address: page.address,

        colors: {
          screenBackgroundColor: page.colors?.screenBackgroundColor ?? '',
          cardBackgroundColor: page.colors?.cardBackgroundColor ?? '',
          cardBorderColor: page.colors?.cardBorderColor ?? '',
          cardInnerBackgroundColor: page.colors?.cardInnerBackgroundColor ?? '',
          cardInnerBorderColor: page.colors?.cardInnerBorderColor ?? '',
          nameColor: page.colors?.nameColor ?? '',
          labelColor: page.colors?.labelColor ?? '',
          valueColor: page.colors?.valueColor ?? '',
        },
      });

      this.services = [...(page.services ?? [])];
      this.image = page.image ?? '';
    } catch (error) {
      console.error('Erro ao carregar:', error);
    } finally {
      this.loading = false;
    }
  }

  hasError(controlName: string, error: string): boolean {
    const control = this.form.get(controlName);

    return !!control && control.hasError(error) && control.touched;
  }

  addService(): void {
    const service = this.serviceInput.trim();

    if (!service) {
      return;
    }

    if (this.services.includes(service)) {
      return;
    }

    this.services.push(service);
    this.serviceInput = '';
  }

  removeService(index: number): void {
    this.services.splice(index, 1);
  }

  async onImageSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    // Permite selecionar o mesmo arquivo novamente
    input.value = '';

    if (!file) {
      return;
    }

    this.imageError = '';

    if (!file.type.startsWith('image/')) {
      this.imageError = 'Selecione um arquivo de imagem válido.';
      return;
    }

    if (file.size > this.imageMaxInputBytes) {
      this.imageError = 'A imagem deve ter no máximo 10 MB.';
      return;
    }

    this.imageProcessing = true;

    try {
      const dataUrl = await this.resizeImage(file);

      if (dataUrl.length > this.imageMaxBytes) {
        this.imageError =
          'Não foi possível comprimir a imagem o suficiente. Tente outra imagem.';
        return;
      }

      this.image = dataUrl;
    } catch (error) {
      console.error('Erro ao processar imagem:', error);
      this.imageError = 'Não foi possível carregar a imagem.';
    } finally {
      this.imageProcessing = false;
    }
  }

  removeImage(): void {
    this.image = '';
    this.imageError = '';
  }

  private resizeImage(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);

        const scale = Math.min(
          1,
          this.imageMaxSize / Math.max(img.width, img.height),
        );
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext('2d');

        if (!context) {
          reject(new Error('CANVAS_NOT_SUPPORTED'));
          return;
        }

        // Fundo branco para imagens com transparência (JPEG não tem alfa)
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, width, height);
        context.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL('image/jpeg', this.imageQuality));
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('INVALID_IMAGE'));
      };

      img.src = objectUrl;
    });
  }

  async save(): Promise<void> {
    if (this.loading || this.imageProcessing) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const user = this.authService.getCurrentUser();

    if (!user) {
      await this.router.navigate(['/login']);
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    const page: Page = {
      ...this.form.getRawValue(),
      userId: user.uid,
      userName: user.displayName || user.email || 'Usuário desconhecido',
      services: [...this.services],
      image: this.image,
    };

    try {
      if (this.isEditing && this.pageId) {
        await this.pageService.update(this.pageId, page);
      } else {
        await this.pageService.create(page);
      }

      await this.router.navigate(['/main']);
    } catch (error) {
      if (error instanceof PageSlugAlreadyExistsError) {
        this.errorMessage = 'Esta URL já está cadastrada. Escolha outra URL.';
      } else {
        this.errorMessage = 'Não foi possível salvar.';
        console.error(error);
      }
    } finally {
      this.loading = false;
    }
  }

  async cancel(): Promise<void> {
    const confirmed = window.confirm(
      'Tem certeza de que deseja cancelar? As alterações não salvas serão perdidas.',
    );

    if (confirmed) {
      await this.router.navigate(['/main']);
    }
  }

  async delete(): Promise<void> {
    if (!this.pageId) {
      return;
    }

    const confirmed = window.confirm('Tem certeza de que deseja excluir?');

    if (!confirmed) {
      return;
    }

    this.loading = true;

    try {
      const user = this.authService.getCurrentUser();

      if (!user) {
        await this.router.navigate(['/login']);
        return;
      }

      const existingPage = await this.pageService.getById(
        this.pageId,
        user.uid,
      );

      if (!existingPage) {
        throw new Error(this.msgNotFound);
      }

      await this.pageService.delete(this.pageId, user.uid);

      await this.router.navigate(['/main']);
    } catch (error) {
      console.error('Erro ao excluir:', error);
      window.alert('Não foi possível excluir.');
    } finally {
      this.loading = false;
    }
  }
}
